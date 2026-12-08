import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { theme } from '../../theme/tokens';

export function StatusMessage({
  title,
  detail,
  busy,
}: {
  title: string;
  detail?: string;
  busy?: boolean;
}) {
  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      {busy && <ActivityIndicator color={theme.accent} />}
      <Text style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 8,
    padding: theme.spacing,
    borderRadius: theme.radius,
    backgroundColor: theme.surface,
  },
  title: { color: theme.text, fontSize: 18, fontWeight: '600' },
  detail: { color: theme.secondary, fontSize: 16 },
});
