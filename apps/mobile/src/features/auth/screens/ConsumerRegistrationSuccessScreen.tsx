
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';

import successIllustration from
  '../../../../assets/auth/registration-success.webp';
import {
  Ionicons,
} from '@expo/vector-icons';

import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { useTypography } from '../../../theme/fonts';
import { brand } from '../../../theme/brand';

type ConsumerRegistrationSuccessScreenProps = {
  mode: 'preview' | 'confirmed';
  onBack: () => void;
  onContinue: () => void;
};

export function ConsumerRegistrationSuccessScreen({
  mode,
  onBack,
  onContinue,
}: ConsumerRegistrationSuccessScreenProps) {
  const font = useTypography();

  const { height } = useWindowDimensions();

  const isPreview = mode === 'preview';

  const nextSteps = isPreview
    ? [
      'Your form details passed local validation.',
      'Account creation will require the registration service.',
      'You can continue to public product verification.',
    ]
    : [
      'Your account details have been received.',
      'Start verifying products.',
      'Follow any required account verification instructions.',
    ];

  return (
    <LinearGradient
      colors={['#F4F5F6', '#EDF6F7', '#D9F2F2']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0.8 }}
      style={styles.container}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Back button */}

          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            style={styles.backButton}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#222222"
            />
          </Pressable>

          {/* Registration status icon */}

          <View
            style={[
              styles.hero,
              {
                paddingTop: Math.min(
                  height * 0.12,
                  104,
                ),
              },
            ]}
          >
            <Image
              source={successIllustration}
              style={styles.illustration}
              contentFit="contain"
              accessible={false}
              transition={0}
            />

            <Text
              accessibilityRole="header"
              style={[styles.heading, font('bold')]}
            >
              {isPreview
                ? 'Registration preview'
                : 'Registration successful!'}
            </Text>

            <Text
              style={[
                styles.description,
                font('regular'),
              ]}
            >
              {isPreview
                ? 'This is a preview of your registration confirmation.'
                : 'Your OCHUKO account has been created successfully.'}
            </Text>
          </View>

          {/* Account status */}

          <View style={styles.details}>
            <View style={styles.statusCard}>
              <Text
                style={[
                  styles.cardHeading,
                  font('semibold'),
                ]}
              >
                Account status
              </Text>

              <Text
                style={[
                  styles.cardDescription,
                  font('regular'),
                ]}
              >
                {isPreview
                  ? 'Your form has been validated. No account has been created yet.'
                  : 'Your consumer registration is complete.'}
              </Text>
            </View>

            {/* Next steps */}

            <View style={styles.nextStepsCard}>
              <Text
                style={[
                  styles.nextStepsHeading,
                  font('medium'),
                ]}
              >
                What happens next?
              </Text>

              <View style={styles.nextSteps}>
                {nextSteps.map((step) => (
                  <View
                    key={step}
                    style={styles.stepRow}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={17}
                      color={brand.colors.primary}
                      accessible={false}
                    />

                    <Text
                      style={[
                        styles.stepText,
                        font('regular'),
                      ]}
                    >
                      {step}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Continue button */}

          <View style={styles.footer}>
            <GradientButton
              label="Continue to verification"
              onPress={onContinue}
              testID="consumer-registration-success-continue"
              style={styles.continueButton}
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  safeArea: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: 16,

    paddingBottom: 24,
  },

  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },

  hero: {
    alignItems: 'center',
    paddingBottom: 28,
  },

  heading: {
    fontSize: 24,
    lineHeight: 30,
    color: brand.colors.primary,
    textAlign: 'center',
    marginTop: 28,
  },

  description: {
    fontSize: 12,
    lineHeight: 18,
    color: '#717070',
    textAlign: 'center',
    maxWidth: 270,
    marginTop: 8,
  },

  details: {
    gap: 8,
  },

  statusCard: {
    backgroundColor: '#F2F2F2',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 14,
    padding: 13,
  },

  cardHeading: {
    fontSize: 14,
    color: '#232323',
    marginBottom: 6,
  },

  cardDescription: {
    fontSize: 12,
    lineHeight: 17,
    color: '#555555',
  },

  nextStepsCard: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderWidth: 1,
    borderColor: '#E9EFEF',
    borderRadius: 14,
    padding: 13,
  },

  nextStepsHeading: {
    fontSize: 14,
    color: '#333333',
    marginBottom: 12,
  },

  nextSteps: {
    gap: 10,
  },

  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  illustration: {
    width: 150,
    height: 150,
  },
  stepText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#666666',
  },

  footer: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingTop: 28,
  },

  continueButton: {
    minHeight: 58,
    elevation: 0,
    shadowOpacity: 0,
  },
});
