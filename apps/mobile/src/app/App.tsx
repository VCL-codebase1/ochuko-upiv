import { AppProviders } from './providers/AppProviders';
import { RootNavigator } from './navigation/RootNavigator';
import { StartupController } from './startup/StartupController';

import { OnboardingGate } from '../features/onboarding/OnboardingGate';
import { FontProvider } from '../theme/fonts';

export default function App() {
  return (
    <FontProvider>
      <AppProviders>
        <StartupController>
          <OnboardingGate>
            <RootNavigator />
          </OnboardingGate>
        </StartupController>
      </AppProviders>
    </FontProvider>
  );
}
