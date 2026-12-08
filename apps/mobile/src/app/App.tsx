import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VerificationScreen } from '../features/verification/VerificationScreen';
import { SessionProvider } from '../services/session';

type Routes = { Verify: undefined };
const Stack = createNativeStackNavigator<Routes>();

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <NavigationContainer>
          <Stack.Navigator>
            <Stack.Screen
              name="Verify"
              component={VerificationScreen}
              options={{ title: 'Ochuko' }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
