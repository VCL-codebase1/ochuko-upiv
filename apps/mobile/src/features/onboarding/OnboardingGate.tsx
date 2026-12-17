import { useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { brand } from '../../theme/brand';

import { OnboardingFlow } from './screens/OnboardingFlow';
import { onboardingStorage } from './services/onboardingStorage';

type OnboardingStatus = 'loading' | 'required' | 'completed';

const STORAGE_TIMEOUT = 1500;

async function withStorageTimeout<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Onboarding storage timeout'));
        }, STORAGE_TIMEOUT);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export function OnboardingGate({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<OnboardingStatus>('loading');

  const completing = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    void withStorageTimeout(onboardingStorage.isCompleted()).then(
      (completed) => {
        if (mounted.current) {
          setStatus(completed ? 'completed' : 'required');
        }
      },
      () => {
        if (mounted.current) {
          setStatus('required');
        }
      },
    );

    return () => {
      mounted.current = false;
    };
  }, []);

  async function completeOnboarding() {
    if (completing.current) {
      return;
    }

    completing.current = true;

    try {
      await withStorageTimeout(onboardingStorage.complete());
    } catch {
      // Storage failure must not block public verification.
      // Onboarding may appear again on the next launch.
    } finally {
      if (mounted.current) {
        setStatus('completed');
      }
    }
  }

  if (status === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          size="small"
          color={brand.colors.white}
          accessibilityLabel="Preparing application"
        />
      </View>
    );
  }

  if (status === 'completed') {
    return <>{children}</>;
  }

  return (
    <OnboardingFlow
      onStartVerifying={() => {
        void completeOnboarding();
      }}
      onExplore={() => {
        void completeOnboarding();
      }}
    />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: brand.colors.navy,
    backgroundImage: brand.gradients.vertical,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
