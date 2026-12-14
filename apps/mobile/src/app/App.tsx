import { AppProviders } from './providers/AppProviders';
import { RootNavigator } from './navigation/RootNavigator';
import { StartupController } from './startup/StartupController';

import { OnboardingGate } from '../features/onboarding/OnboardingGate';

export default function App() {
  return (
    <AppProviders>
      <StartupController>
        <OnboardingGate>
          <RootNavigator />
        </OnboardingGate>
      </StartupController>
    </AppProviders>
  );
}
