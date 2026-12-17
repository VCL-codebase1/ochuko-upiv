import { Image } from 'expo-image';

import {
  ScrollView,
  StyleSheet,
  Text,
  Animated,
  View,
  useWindowDimensions,
} from 'react-native';
import type { SlideMotion } from '../data/onboardingMotion';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GradientButton } from '../../../components/ui/GradientButton';
import { brand } from '../../../theme/brand';

import logo from '../../../../assets/splash/splash-final.png';
import { useTypography } from '../../../theme/fonts';

type WelcomeScreenProps = {
  onStartVerifying: () => void;
  onExplore: () => void;
  motion?: SlideMotion;
};

export function WelcomeScreen({
  onStartVerifying,
  onExplore,
  motion,
}: WelcomeScreenProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const font = useTypography();
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      <View
        style={[
          styles.hero,
          {
            minHeight: height * 0.72,
            paddingTop: insets.top + 32,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.heroContent,
            motion && {
              opacity: motion.textOpacity,
              transform: [
                {
                  translateY: motion.textTranslateY,
                },
              ],
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.heading, font('bold')]}
          >
            Welcome
          </Text>

          <Image
            source={logo}
            style={styles.logo}
            contentFit="contain"
            transition={0}
            accessible={false}
          />

          <Text style={styles.wordmark}>OCHUKO</Text>

          <Text style={[styles.description, font('regular')]}>
            Your first step towards more informed and confident product
            verification starts here.
          </Text>
        </Animated.View>
      </View>

      <View
        style={[
          styles.actions,
          {
            paddingBottom: Math.max(insets.bottom + 20, 24),
          },
        ]}
      >
        <GradientButton
          label="Start Verifying"
          variant="outline"
          onPress={onStartVerifying}
          testID="welcome-start-verifying"
        />

        <GradientButton
          label="Explore OCHUKO"
          onPress={onExplore}
          testID="welcome-explore"
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: brand.colors.background,
    backgroundImage: brand.gradients.surface,
  },

  scrollContent: {
    flexGrow: 1,
  },

  hero: {
    width: '100%',
    backgroundColor: brand.colors.navy,
    backgroundImage: brand.gradients.vertical,
    borderBottomLeftRadius: brand.radius.xxl,
    borderBottomRightRadius: brand.radius.xxl,
    paddingHorizontal: brand.spacing.lg,
    paddingBottom: brand.spacing.xxl,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },

  heroContent: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },

  heading: {
    fontSize: 40,
    fontWeight: '700',
    color: brand.colors.white,
    textAlign: 'center',
    marginBottom: 32,
  },

  logo: {
    width: 160,
    height: (160 * 225) / 372,
    marginBottom: 24,
  },

  wordmark: {
    fontSize: 30,
    fontWeight: '700',
    color: brand.colors.white,
    letterSpacing: 2,
    textAlign: 'center',
  },

  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#E9F3FF',
    textAlign: 'center',
    maxWidth: 270,
    marginTop: 24,
  },

  actions: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: brand.spacing.md,
    paddingTop: brand.spacing.lg,
    gap: 12,
  },
});
