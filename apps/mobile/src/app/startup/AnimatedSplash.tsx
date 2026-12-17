
import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';

import {
  Animated,
  Easing,
  Image as NativeImage,
  StyleSheet,
  View,
} from 'react-native';

import openingFrame from '../../../assets/splash/splash-opening.png';
import animation from '../../../assets/splash/ochuko-splash-v3.webp';
import finalFrame from '../../../assets/splash/splash-final.png';

const EYE_DURATION = 3212;
const TEXT_DURATION = 400;

export const SPLASH_DURATION = 4300;
export const SPLASH_BACKGROUND = '#154578';

export const SPLASH_GRADIENT =
  'linear-gradient(177.96deg, #2072B4 -0.24%, #071737 98.28%)';

type AnimatedSplashProps = {
  phase: 'opening' | 'playing' | 'final';
  onReady: () => void;
  onError: () => void;
};

export function AnimatedSplash({
  phase,
  onReady,
  onError,
}: AnimatedSplashProps) {
  const [animationDisplayed, setAnimationDisplayed] =
    useState(false);

  const [eyeFinished, setEyeFinished] =
    useState(false);

  const [finalFrameReady, setFinalFrameReady] =
    useState(false);

  const reportedPhase = useRef<
    AnimatedSplashProps['phase'] | null
  >(null);

  const titleProgress = useRef(
    new Animated.Value(0),
  ).current;

  const subtitleProgress = useRef(
    new Animated.Value(0),
  ).current;

  // Begin the reveal timeline only after the animated
  // WebP has been displayed.
  useEffect(() => {
    if (phase !== 'playing' || !animationDisplayed) {
      return;
    }

    const reveal = Animated.stagger(100, [
      Animated.timing(titleProgress, {
        toValue: 1,
        duration: TEXT_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      Animated.timing(subtitleProgress, {
        toValue: 1,
        duration: TEXT_DURATION,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    const timer = setTimeout(() => {
      setEyeFinished(true);
      reveal.start();
    }, EYE_DURATION);

    return () => {
      clearTimeout(timer);
      reveal.stop();
    };
  }, [
    phase,
    animationDisplayed,
    titleProgress,
    subtitleProgress,
  ]);

  const source =
    phase === 'opening'
      ? openingFrame
      : phase === 'final'
        ? finalFrame
        : animation;

  const showFinalEye =
    phase === 'final' || eyeFinished;

  const showFinalImage =
    showFinalEye && finalFrameReady;

  const showOpeningImage =
    !showFinalImage &&
    (phase !== 'playing' || !animationDisplayed);

  const titleTranslateY =
    titleProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [24, 0],
    });

  const subtitleTranslateY =
    subtitleProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [16, 0],
    });

  const showStaticBrand = phase === 'final';

  // Notify the startup controller only once per phase.
  function handleImageDisplay() {
    if (
      phase === 'final' ||
      reportedPhase.current === phase
    ) {
      return;
    }

    if (phase === 'opening') {
      reportedPhase.current = phase;
      onReady();
      return;
    }

    if (!eyeFinished && !animationDisplayed) {
      reportedPhase.current = phase;
      setAnimationDisplayed(true);
      onReady();
    }
  }

  function handleImageError() {
    if (!showFinalImage) {
      onError();
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        {/* Persistent opening-frame fallback */}

        <NativeImage
          key="opening-fallback"
          testID="splash-opening-fallback"
          source={openingFrame}
          resizeMode="contain"
          fadeDuration={0}
          style={[
            styles.image,
            styles.absoluteImage,
            {
              opacity: showOpeningImage ? 1 : 0,
            },
          ]}
          accessible={false}
        />

        {/* Primary animated eye layer */}

        <Image
          key={`splash-primary-${phase}`}
          testID="splash-primary-image"
          source={source}
          style={[
            styles.image,
            showFinalImage && styles.hiddenImage,
          ]}
          contentFit="contain"
          priority="high"
          cachePolicy="memory-disk"
          autoplay={
            phase === 'playing' && !eyeFinished
          }
          transition={0}
          onDisplay={handleImageDisplay}
          onError={handleImageError}
          accessible={false}
        />

        {/* Preloaded final eye layer */}

        <NativeImage
          key="final-fallback"
          testID="splash-final-fallback"
          source={finalFrame}
          resizeMode="contain"
          fadeDuration={0}
          onLoad={() => setFinalFrameReady(true)}
          onError={() => setFinalFrameReady(false)}
          style={[
            styles.image,
            styles.absoluteImage,
            {
              opacity: showFinalImage ? 1 : 0,
            },
          ]}
          accessible={false}
        />

        {/* Brand name and tagline */}

        <View style={styles.brandContainer}>
          <View style={styles.titleMask}>
            <Animated.Text
              style={[
                styles.title,
                {
                  opacity: showStaticBrand
                    ? 1
                    : titleProgress,
                  transform: [
                    {
                      translateY: showStaticBrand
                        ? 0
                        : titleTranslateY,
                    },
                  ],
                },
              ]}
            >
              OCHUKO
            </Animated.Text>
          </View>

          <View style={styles.subtitleMask}>
            <Animated.Text
              style={[
                styles.subtitle,
                {
                  opacity: showStaticBrand
                    ? 1
                    : subtitleProgress,
                  transform: [
                    {
                      translateY: showStaticBrand
                        ? 0
                        : subtitleTranslateY,
                    },
                  ],
                },
              ]}
            >
              UPIV-TRUSTECH
            </Animated.Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SPLASH_BACKGROUND,
    backgroundImage: SPLASH_GRADIENT,
    justifyContent: 'center',
    alignItems: 'center',
  },

  logoContainer: {
    width: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },

  image: {
    width: 200,
    height: (200 * 225) / 372,
  },

  absoluteImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },

  hiddenImage: {
    opacity: 0,
  },

  brandContainer: {
    width: 280,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },

  titleMask: {
    overflow: 'hidden',
  },

  subtitleMask: {
    overflow: 'hidden',
    marginTop: 4,
  },

  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: 4,
    color: '#FFFFFF',
    textAlign: 'center',
    includeFontPadding: false,
  },

  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.5,
    color: '#B1D8CB',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
