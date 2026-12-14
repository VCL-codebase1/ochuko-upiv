
import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
} from 'react-native';

import openingFrame from '../../../assets/splash/splash-opening.png';
import animation from '../../../assets/splash/ochuko-splash-v3.webp';
import finalFrame from '../../../assets/splash/splash-final.png';

const EYE_DURATION = 3212;
const TEXT_DURATION = 400;

export const SPLASH_DURATION = 4300;
export const SPLASH_BACKGROUND = '#F6F8F7';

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

  const [eyeFinished, setEyeFinished] = useState(false);

  const titleProgress = useRef(
    new Animated.Value(0),
  ).current;

  const subtitleProgress = useRef(
    new Animated.Value(0),
  ).current;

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
      : phase === 'final' || eyeFinished
        ? finalFrame
        : animation;

  const titleTranslateY = titleProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [24, 0],
  });

  const subtitleTranslateY =
    subtitleProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [16, 0],
    });

  const showStaticBrand = phase === 'final';

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Image
          key={`${phase}-${eyeFinished}`}
          source={source}
          style={styles.image}
          contentFit="contain"
          autoplay={
            phase === 'playing' && !eyeFinished
          }
          transition={0}
          onDisplay={() => {
            if (phase === 'opening') {
              onReady();
            }

            if (
              phase === 'playing' &&
              !eyeFinished &&
              !animationDisplayed
            ) {
              setAnimationDisplayed(true);
              onReady();
            }
          }}
          onError={onError}
          accessible={false}
        />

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
    justifyContent: 'center',
    alignItems: 'center',
  },

  logoContainer: {
    width: 200,
    height: (200 * 225) / 372,
    alignItems: 'center',
  },

  image: {
    width: 200,
    height: (200 * 225) / 372,
  },

  brandContainer: {
    position: 'absolute',
    top: '100%',
    width: 280,
    alignItems: 'center',
    marginTop: -12,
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
    color: '#17689C',
    textAlign: 'center',
    includeFontPadding: false,
  },

  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.5,
    color: '#168B98',
    textAlign: 'center',
    includeFontPadding: false,
  },
});
