import { useState } from 'react';

import { AppProviders } from './providers/AppProviders';
import { RootNavigator } from './navigation/RootNavigator';
import { StartupController } from './startup/StartupController';

import { OnboardingGate } from '../features/onboarding/OnboardingGate';
import { FontProvider } from '../theme/fonts';

import type { RootStackParamList } from './navigation/types';

export default function App() {
  const [initialRouteName, setInitialRouteName] =
    useState<keyof RootStackParamList>('Verify');

  return (
    <FontProvider>
      <AppProviders>
        <StartupController>
          <OnboardingGate
            onComplete={(destination) => {
              setInitialRouteName(
                destination === 'explore'
                  ? 'AccountEntry'
                  : 'Verify',
              );
            }}
          >
            <RootNavigator
              initialRouteName={initialRouteName}
            />
          </OnboardingGate>
        </StartupController>
      </AppProviders>
    </FontProvider>
  );
}