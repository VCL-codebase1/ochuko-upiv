import { AppProviders } from './providers/AppProviders';
import { RootNavigator } from './navigation/RootNavigator';
import { StartupController } from './startup/StartupController';

export default function App() {
  return (
    <AppProviders>
      <StartupController>
        <RootNavigator />
      </StartupController>
    </AppProviders>
  );
}
