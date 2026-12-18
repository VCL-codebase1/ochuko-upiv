
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { FloatingIllustration } from './FloatingIllustration';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brand } from '../../../theme/brand';
import { useTypography } from '../../../theme/fonts';
import { OchukoLogo } from '../../../components/brand/OchukoLogo';

import type { OnboardingContent } from '../data/onboardingContent';

import {
  onboardingMotion,
  type SlideMotion,
} from '../data/onboardingMotion';

import { PaginationIndicator } from './PaginationIndicator';

type OnboardingSlideProps = {
  content: OnboardingContent;
  activeIndex: number;
  pageCount: number;
  onNext: () => void;
  onBack: () => void;
  // onSkip: () => void;
  motion?: SlideMotion;
  progress?: Animated.AnimatedInterpolation<number>;
  isActive: boolean;
  reducedMotion?: boolean;
  isAnimationActive?: boolean;
};

export function OnboardingSlide({
  content,
  activeIndex,
  pageCount,
  onNext,
  onBack,
  // onSkip,
  motion,
  progress,
  isActive,
  isAnimationActive = isActive,
  reducedMotion = false,
}: OnboardingSlideProps) {
  const { width, height } = useWindowDimensions();

  const insets = useSafeAreaInsets();
  const font = useTypography();

  const isFirstSlide = activeIndex === 0;
  const isLastSlide = activeIndex === pageCount - 1;

  const availableHeight =
    height - insets.top - insets.bottom;

  const isCompact = availableHeight < 680;

  const illustrationWidth = Math.min(
    width - 32,
    440,
  );

  const illustrationHeight = Math.max(
    180,
    Math.min(
      illustrationWidth * 1.12,
      availableHeight * 0.51,
      460,
    ),
  );

  const headingSize = width < 360
    ? 26
    : brand.typography.heading;

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: Math.max(
            insets.bottom,
            brand.spacing.md,
          ),
        },
      ]}
    >
      {/* Header */}

      <View style={styles.header}>
        <View style={styles.headerSide} />

        <View style={styles.headerCenter}>
          <OchukoLogo size={32} />
        </View>
{/* 
        <View style={styles.headerSide}>
          {!isLastSlide && (
            <Pressable
              onPress={onSkip}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding"
              testID="onboarding-skip"
              style={({ pressed }) => [
                styles.skipButton,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.skipText,
                  font('bold'),
                ]}
              >
                Skip
              </Text>
            </Pressable>
          )}
        </View> */}
      </View>

      {/* Main content */}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingVertical: isCompact
              ? brand.spacing.sm
              : brand.spacing.lg,
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        nestedScrollEnabled
      >
        {/* Illustration */}
        {/* 
        <View
          style={[
            styles.illustrationContainer,
            {
              width: illustrationWidth,
              height: illustrationHeight,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.illustrationWrapper,
              motion && {
                transform: [
                  {
                    translateX:
                      motion.imageTranslateX,
                  },
                  {
                    scale:
                      onboardingMotion.imageScale,
                  },
                ],
              },
            ]}
          >
            <Image
              source={content.image}
              style={styles.illustration}
              contentFit="contain"
              contentPosition="center"
              transition={0}
              accessible={false}
            />
          </Animated.View>
        </View> */}

        <FloatingIllustration
          content={content}
          width={illustrationWidth}
          height={illustrationHeight}
          slideIndex={activeIndex}
        active={isAnimationActive}
          reducedMotion={reducedMotion}
          progress={progress}
        />


        {/* Heading and description */}

        <Animated.View
          style={[
            styles.copyContainer,
            {
              marginTop: isCompact
                ? brand.spacing.md
                : brand.spacing.xl,
            },
            motion && {
              opacity: motion.textOpacity,
              transform: [
                {
                  translateY:
                    motion.textTranslateY,
                },
              ],
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              font('bold'),
              {
                fontSize: headingSize,
                lineHeight: headingSize * 1.2,
              },
            ]}
          >
            {content.title}
          </Text>

          <Text
            style={[
              styles.description,
              font('regular'),
            ]}
          >
            {content.description}
          </Text>
        </Animated.View>
      </ScrollView>

      {/* Bottom navigation */}

      {/* <View style={styles.footer}>
        <Pressable
          onPress={onBack}
          disabled={isFirstSlide}
          accessibilityRole="button"
          accessibilityLabel="Previous slide"
          accessibilityState={{
            disabled: isFirstSlide,
          }}
          testID="onboarding-back"
          style={({ pressed }) => [
            styles.backButton,
            isFirstSlide &&
            styles.disabledButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={
              isFirstSlide
                ? brand.colors.disabledText
                : brand.colors.navy
            }
          />
        </Pressable>

        <View style={styles.pagination}>
          <PaginationIndicator
            count={pageCount}
            activeIndex={activeIndex}
            progress={progress}
          />
        </View>

        <Pressable
          onPress={onNext}
          accessibilityRole="button"
          accessibilityLabel={content.buttonLabel}
          testID="onboarding-next"
          style={({ pressed }) => [
            isLastSlide
              ? styles.getStartedButton
              : styles.nextButton,
            pressed && styles.pressed,
          ]}
        >
          {isLastSlide ? (
            <Text
              style={[
                styles.getStartedText,
                font('bold'),
              ]}
            >
              {content.buttonLabel}
            </Text>
          ) : (
            <Ionicons
              name="arrow-forward"
              size={24}
              color={brand.colors.white}
            />
          )}
        </Pressable>
      </View> */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: brand.colors.white,
  },

  header: {
    minHeight: 64,
    paddingHorizontal: brand.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerSide: {
    // width: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  skipButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  skipText: {
    fontSize: brand.typography.body,
    color: brand.colors.primary,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: brand.spacing.md,
  },

  illustrationContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  illustrationWrapper: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },

  illustration: {
    width: '90%',
    height: '90%',
  },

  copyContainer: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    paddingHorizontal: brand.spacing.sm,
  },

  title: {
    fontWeight: '700',
    letterSpacing: -0.7,
    color: brand.colors.navy,
    textAlign: 'center',
  },

  description: {
    fontSize: brand.typography.body,
    lineHeight: 25,
    color: brand.colors.text,
    textAlign: 'center',
    marginTop: brand.spacing.md,
    maxWidth: 330,
  },

  footer: {
    minHeight: 76,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: brand.spacing.lg,
    paddingTop: brand.spacing.md,
    paddingBottom: brand.spacing.sm,
  },

  backButton: {
    width: 52,
    height: 52,
    borderRadius: brand.radius.full,
    backgroundColor: brand.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    backgroundColor: brand.colors.disabled,
    opacity: 0.65,
  },

  nextButton: {
    width: 52,
    height: 52,
    borderRadius: brand.radius.full,
    backgroundColor: brand.colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pagination: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: brand.spacing.sm,
  },

  getStartedButton: {
    minHeight: 52,
    borderRadius: brand.radius.full,
    paddingHorizontal: brand.spacing.lg,
    paddingVertical: 12,
    backgroundColor: brand.colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },

  getStartedText: {
    fontSize: brand.typography.body,
    fontWeight: '700',
    color: brand.colors.white,
  },

  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
});
