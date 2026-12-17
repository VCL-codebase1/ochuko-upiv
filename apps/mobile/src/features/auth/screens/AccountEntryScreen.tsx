
import { Image } from 'expo-image';
import joinNetworkImage from '../../../../assets/auth/join-network.webp';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  // useWindowDimensions,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';

import logo from '../../../../assets/splash/splash-final.png';

type AccountEntryScreenProps = {
  onCreateAccount: () => void;
  onSignIn: () => void;
  onContinueAsGuest: () => void;
};

export function AccountEntryScreen({
  onCreateAccount,
  onSignIn,
  onContinueAsGuest,
}: AccountEntryScreenProps) {
  const font = useTypography();

  // const { height } = useWindowDimensions();

  // const visualHeight = Math.min(
  //   320,
  //   Math.max(200, height * 0.338),
  // );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.logoContainer}>
            <Image
              source={logo}
              style={styles.logo}
              contentFit="contain"
              accessible={false}
            />

            <Text style={[styles.wordmark, font('semibold')]}>
              OCHUKO
            </Text>
          </View>

          <View style={styles.introduction}>
            <Text
              accessibilityRole="header"
              style={[styles.heading, font('bold')]}
            >
              Join the OCHUKO network.
            </Text>

            <Text
              style={[styles.description, font('regular')]}
            >
              Create an account to access product verification,
              registration, traceability and compliance services.
            </Text>
          </View>

          <View style={styles.imageContainer}>
            <Image
              source={joinNetworkImage}
              style={styles.heroImage}
              contentFit="cover"
              contentPosition="center"
              transition={300}
              priority="high"
              accessible
              accessibilityLabel="Two people verifying a product using a smartphone"
            />
          </View>

          <View style={styles.actions}>
            <GradientButton
              label="Create an account"
              onPress={onCreateAccount}
              testID="account-entry-create"
              style={styles.primaryButton}
            />

            <GradientButton
              label="Sign in"
              variant="outline"
              onPress={onSignIn}
              testID="account-entry-sign-in"
            />
          </View>

          <View style={styles.footer}>
            <Text
              style={[styles.footerText, font('regular')]}
            >
              Just verifying a product? You can continue{' '}
              <Text
                accessibilityRole="link"
                onPress={onContinueAsGuest}
                style={[styles.guestLink, font('regular')]}
                testID="account-entry-guest"
              >
                without an account.
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F6',
    backgroundImage:
      'linear-gradient(110deg, #F3F5F6 40%, #EAF3F5 100%)',
  },

  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },

  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },

  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  logo: {
    width: 24,
    height: 24,
  },

  wordmark: {
    fontSize: 17,
    color: brand.colors.primary,
  },

  introduction: {
    marginTop: 42,
  },

  heading: {
    fontSize: 24,
    lineHeight: 30,
    color: '#222222',
    maxWidth: 280,
  },

  description: {
    fontSize: 12,
    lineHeight: 19,
    color: '#717070',
    maxWidth: 290,
    marginTop: 8,
  },

  visualContainer: {
    width: '100%',
    backgroundColor: '#D9D9D9',
    borderRadius: 12,
    marginTop: 44,
    overflow: 'hidden',
  },

  actions: {
    gap: 6,
    marginTop: 40,
  },

  primaryButton: {
    elevation: 0,
    shadowOpacity: 0,
  },

  footer: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingTop: 36,
    paddingHorizontal: 24,
  },

  footerText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    color: '#666666',
  },
  imageContainer: {
    width: '100%',
    aspectRatio: 358 / 285,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#D9D9D9',
    marginTop: 44,
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },
  guestLink: {
    color: '#0BB6AA',
  },
});
