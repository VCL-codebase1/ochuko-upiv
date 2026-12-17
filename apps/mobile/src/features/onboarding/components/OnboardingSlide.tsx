import { Image } from 'expo-image';

import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTypography } from '../../../theme/fonts';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { GradientButton } from '../../../components/ui/GradientButton';
import { brand } from '../../../theme/brand';

import type { OnboardingContent } from '../data/onboardingContent';

import { PaginationIndicator } from './PaginationIndicator';
import { onboardingMotion, type SlideMotion } from '../data/onboardingMotion';
type OnboardingSlideProps = {
  content: OnboardingContent;
  activeIndex: number;
  pageCount: number;
  onNext: () => void;
  onSkip: () => void;
  motion?: SlideMotion;
  progress?: Animated.AnimatedInterpolation<number>;
};
export function OnboardingSlide({
  content,
  activeIndex,
  pageCount,
  onNext,
  onSkip,
  motion,
  progress,
}: OnboardingSlideProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const font = useTypography();
  const imageHeight = Math.max(
    200,
    Math.min(width * (444 / 390), height * 0.54),
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      bounces={false}
    >
      <View style={[styles.imageContainer, { height: imageHeight }]}>
        <Animated.View
          style={[
            styles.image,
            motion && {
              transform: [
                {
                  translateX: motion.imageTranslateX,
                },
                {
                  scale: onboardingMotion.imageScale,
                },
              ],
            },
          ]}
        >
          <Image
            source={content.image}
            style={styles.image}
            contentFit="cover"
            transition={0}
            accessible={false}
          />
        </Animated.View>
        <LinearGradient
          colors={['rgba(102, 102, 102, 0)', 'rgba(0, 0, 0, 0.6)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          locations={[0, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip"
          testID="onboarding-skip"
          onPress={onSkip}
          style={({ pressed }) => [
            styles.skipButton,
            { top: insets.top + 12 },
            pressed && styles.skipPressed,
          ]}
        >
          <Text style={[styles.skipLabel, font('medium')]}>Skip</Text>
        </Pressable>

        <View style={styles.pagination}>
          <PaginationIndicator
            count={pageCount}
            activeIndex={activeIndex}
            progress={progress}
          />
        </View>
      </View>

      <View
        style={[
          styles.content,
          {
            paddingBottom: Math.max(insets.bottom + 24, 40),
          },
        ]}
      >
        <Animated.View
          style={[
            styles.textContainer,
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
          <Text accessibilityRole="header" style={[styles.title, font('bold')]}>
            {content.title}
          </Text>

          <Text style={[styles.description, font('regular')]}>
            {content.description}
          </Text>
        </Animated.View>

        <View style={styles.buttonContainer}>
          <GradientButton
            label={content.buttonLabel}
            onPress={onNext}
            testID="onboarding-next"
          />
        </View>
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

  imageContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    borderBottomLeftRadius: brand.radius.md,
    borderBottomRightRadius: brand.radius.md,
    // backgroundColor: brand.colors.border,
    backgroundColor: '#D9D9D9',
  },

  image: {
    width: '100%',
    height: '100%',
  },

  skipButton: {
    position: 'absolute',
    right: brand.spacing.md,
    minWidth: 68,
    minHeight: 44,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: brand.radius.sm,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },

  skipPressed: {
    opacity: 0.75,
  },

  skipLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: brand.colors.text,
  },

  pagination: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  content: {
    flexGrow: 1,
    paddingHorizontal: brand.spacing.md,
    paddingTop: brand.spacing.xxl,
  },

  textContainer: {
    alignItems: 'center',
    paddingHorizontal: brand.spacing.md,
    marginBottom: brand.spacing.xl,
  },

  title: {
    fontSize: 24,
    fontWeight: '700',
    color: brand.colors.text,
    textAlign: 'center',
  },

  description: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
    color: brand.colors.textSecondary,
    textAlign: 'center',
    marginTop: brand.spacing.md,
    maxWidth: 340,
  },

  buttonContainer: {
    marginTop: 'auto',
    paddingTop: brand.spacing.lg,
  },
});
