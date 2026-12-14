import { Animated } from 'react-native';

export const onboardingMotion = {
  imageParallax: 12,
  imageScale: 1.12,
  textOffset: 18,
  minimumOpacity: 0.45,
} as const;

export type SlideMotion = {
  imageTranslateX: Animated.AnimatedInterpolation<number>;
  textTranslateY: Animated.AnimatedInterpolation<number>;
  textOpacity: Animated.AnimatedInterpolation<number>;
};

export function createSlideMotion(
  progress: Animated.AnimatedInterpolation<number>,
  index: number,
): SlideMotion {
  const inputRange = [index - 1, index, index + 1];

  return {
    imageTranslateX: progress.interpolate({
      inputRange,
      outputRange: [
        -onboardingMotion.imageParallax,
        0,
        onboardingMotion.imageParallax,
      ],
      extrapolate: 'clamp',
    }),

    textTranslateY: progress.interpolate({
      inputRange,
      outputRange: [
        onboardingMotion.textOffset,
        0,
        onboardingMotion.textOffset,
      ],
      extrapolate: 'clamp',
    }),

    textOpacity: progress.interpolate({
      inputRange,
      outputRange: [
        onboardingMotion.minimumOpacity,
        1,
        onboardingMotion.minimumOpacity,
      ],
      extrapolate: 'clamp',
    }),
  };
}
