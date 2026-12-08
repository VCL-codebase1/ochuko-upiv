import { useEffect, useRef, useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusMessage } from '../../../components/feedback/StatusMessage';
import { apiBaseUrl } from '../../../config/api';
import { theme } from '../../../theme/tokens';
import { checkCode, type CheckResult } from '../api/verification.api';

type Status = 'idle' | 'loading' | 'unconfigured' | CheckResult['kind'];
const labels: Record<
  Exclude<Status, 'result'>,
  { title: string; detail?: string }
> = {
  idle: {
    title: 'Check a product code',
    detail: 'Enter the code printed on the product.',
  },
  loading: { title: 'Checking code…' },
  unconfigured: {
    title: 'Verification temporarily unavailable',
    detail: 'This build has no verification service configured.',
  },
  invalid: { title: 'Enter a valid product code' },
  unavailable: {
    title: 'Verification temporarily unavailable',
    detail: 'Try again later.',
  },
  network: {
    title: 'Could not connect',
    detail: 'Check your connection and try again.',
  },
  limited: { title: 'Too many checks', detail: 'Wait a minute and try again.' },
};

export function VerificationScreen() {
  const [code, setCode] = useState('');
  const [state, setState] = useState<
    CheckResult | { kind: 'idle' | 'loading' | 'unconfigured' }
  >({ kind: 'idle' });
  const pending = useRef<AbortController | undefined>(undefined);

  useEffect(
    () => () => {
      const request = pending.current;
      pending.current = undefined;
      request?.abort();
    },
    [],
  );

  async function submit() {
    if (pending.current) return;
    const value = code.trim();
    if (!value) {
      setState({ kind: 'invalid' });
      return;
    }
    const baseUrl = apiBaseUrl();
    if (!baseUrl) {
      setState({ kind: 'unconfigured' });
      return;
    }
    const request = new AbortController();
    pending.current = request;
    setState({ kind: 'loading' });
    const timeout = setTimeout(() => request.abort(), 8_000);
    try {
      const result = await checkCode(baseUrl, value, request.signal);
      if (pending.current === request) setState(result);
    } finally {
      clearTimeout(timeout);
      if (pending.current === request) pending.current = undefined;
    }
  }

  return (
    <SafeAreaView style={styles.page} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Product code</Text>
        <TextInput
          accessibilityLabel="Product code"
          testID="product-code"
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          editable={state.kind !== 'loading'}
          value={code}
          onChangeText={setCode}
          onSubmitEditing={() => void submit()}
        />
        <Button
          title="Verify code"
          testID="verify-code"
          color={theme.accent}
          disabled={state.kind === 'loading'}
          onPress={() => void submit()}
        />
        {state.kind === 'result' ? (
          <StatusMessage
            title={state.data.statusLabel}
            detail={[state.data.message, ...state.data.limitations].join(
              '\n\n',
            )}
          />
        ) : (
          <StatusMessage
            {...labels[state.kind]}
            busy={state.kind === 'loading'}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.background },
  content: { padding: theme.spacing, gap: 12 },
  label: { color: theme.text, fontSize: 16, fontWeight: '600' },
  input: {
    backgroundColor: theme.surface,
    borderColor: theme.border,
    borderWidth: 1,
    borderRadius: theme.radius,
    color: theme.text,
    padding: 12,
    fontSize: 18,
  },
});
