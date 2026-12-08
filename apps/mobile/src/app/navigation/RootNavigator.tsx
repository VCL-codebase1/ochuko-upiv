import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { VerificationScreen } from '../../features/verification/screens/VerificationScreen';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen
          name="Verify"
          component={VerificationScreen}
          options={{ title: 'Ochuko' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
