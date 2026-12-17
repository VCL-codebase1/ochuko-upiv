
import { Alert } from 'react-native';

import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { VerificationScreen } from '../../features/verification/screens/VerificationScreen';
import { BusinessRegistrationScreen } from
  '../../features/auth/screens/BusinessRegistrationScreen';
import { AccountEntryScreen } from '../../features/auth/screens/AccountEntryScreen';
import { AccountTypeScreen } from '../../features/auth/screens/AccountTypeScreen';
import { ConsumerRegistrationScreen } from '../../features/auth/screens/ConsumerRegistrationScreen';
import { EmailVerificationScreen } from '../../features/auth/screens/EmailVerificationScreen';
import { ConsumerRegistrationSuccessScreen } from '../../features/auth/screens/ConsumerRegistrationSuccessScreen';

import type { RootStackParamList } from './types';

const Stack =
  createNativeStackNavigator<RootStackParamList>();

type RootNavigatorProps = {
  initialRouteName?: keyof RootStackParamList;
};

export function RootNavigator({
  initialRouteName = 'Verify',
}: RootNavigatorProps) {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRouteName}
      >
        {/* Public product verification */}

        <Stack.Screen
          name="Verify"
          component={VerificationScreen}
          options={{
            title: 'Ochuko',
          }}
        />

        {/* Account entry */}

        <Stack.Screen
          name="AccountEntry"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        >
          {({ navigation }) => (
            <AccountEntryScreen
              onCreateAccount={() =>
                navigation.navigate('AccountType')
              }
              onSignIn={() =>
                Alert.alert('Sign in', 'Coming soon')
              }
              onContinueAsGuest={() =>
                navigation.replace('Verify')
              }
            />
          )}
        </Stack.Screen>

        {/* Account type selection */}

        <Stack.Screen
          name="AccountType"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          {({ navigation }) => (
            <AccountTypeScreen
              onContinue={(accountType) => {
                switch (accountType) {
                  case 'consumer':
                    navigation.navigate('ConsumerRegistration');
                    break;

                  case 'business':
                    navigation.navigate('BusinessAccountRegistration');
                    break;

                  case 'professional':
                    Alert.alert(
                      'Professional registration',
                      'Coming soon',
                    );
                    break;
                }
              }}
            />
          )}
        </Stack.Screen>

        {/* Consumer registration */}

        <Stack.Screen
          name="ConsumerRegistration"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          {({ navigation }) => (
            <ConsumerRegistrationScreen
              onSubmit={() => {
                if (__DEV__) {
                  navigation.navigate(
                    'ConsumerEmailVerification',
                  );
                  return;
                }

                Alert.alert(
                  'Registration unavailable',
                  'The registration service is not connected yet.',
                );
              }}
              onSignIn={() => {
                Alert.alert(
                  'Sign in',
                  'Coming soon',
                );
              }}
            />
          )}
        </Stack.Screen>

        {/* Consumer email verification */}

        <Stack.Screen
          name="ConsumerEmailVerification"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          {({ navigation }) => (
            <EmailVerificationScreen
              mode="preview"
              onBack={() => navigation.goBack()}
              onVerify={(code) => {
                if (!__DEV__ || code !== '22222') {
                  return Promise.reject(
                    new Error(
                      'Invalid preview verification code',
                    ),
                  );
                }

                navigation.reset({
                  index: 1,
                  routes: [
                    {
                      name: 'AccountEntry',
                    },
                    {
                      name: 'ConsumerRegistrationSuccess',
                      params: {
                        mode: 'preview',
                      },
                    },
                  ],
                });

                return Promise.resolve();
              }}
              onResend={() => {
                if (!__DEV__) {
                  return Promise.reject(
                    new Error(
                      'Verification service unavailable',
                    ),
                  );
                }

                return Promise.resolve();
              }}
            />
          )}
        </Stack.Screen>

        {/* Consumer registration confirmation */}

        <Stack.Screen
          name="ConsumerRegistrationSuccess"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        >
          {({ navigation, route }) => (
            <ConsumerRegistrationSuccessScreen
              mode={route.params.mode}
              onBack={() => {
                navigation.goBack();
              }}
              onContinue={() => {
                navigation.reset({
                  index: 0,
                  routes: [
                    {
                      name: 'Verify',
                    },
                  ],
                });
              }}
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="BusinessAccountRegistration"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          {({ navigation }) => (
            <ConsumerRegistrationScreen
              onSubmit={() => {
                if (!__DEV__) {
                  Alert.alert(
                    'Registration unavailable',
                    'The registration service is not connected yet.',
                  );

                  return;
                }

                navigation.navigate('BusinessCategory');
              }}
              onSignIn={() =>
                Alert.alert('Sign in', 'Coming soon')
              }
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="BusinessCategory"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: false,
          }}
        >
          {({ navigation }) => (
            <BusinessRegistrationScreen
              onBack={() => navigation.goBack()}
              onComplete={() => {
                if (!__DEV__) return;

                navigation.navigate(
                  'BusinessEmailVerification',
                );
              }}
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="BusinessEmailVerification"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        >
          {({ navigation }) => (
            <EmailVerificationScreen
              mode="preview"
              onBack={() => navigation.goBack()}
              onVerify={async (code) => {
                if (!__DEV__ || code !== '22222') {
                  throw new Error(
                    'Invalid preview verification code',
                  );
                }

                Alert.alert(
                  'Business registration preview complete',
                  'No real account has been created or documents uploaded.',
                  [
                    {
                      text: 'Done',
                      onPress: () =>
                        navigation.reset({
                          index: 0,
                          routes: [
                            { name: 'AccountEntry' },
                          ],
                        }),
                    },
                  ],
                );
              }}
              onResend={async () => {
                if (!__DEV__) {
                  throw new Error(
                    'Verification service unavailable',
                  );
                }
              }}
            />
          )}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}
