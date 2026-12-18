
import { useRef } from 'react';
import type { ComponentRef } from 'react';

import { Image } from 'expo-image';
import { BlurTargetView } from 'expo-blur';

import {
  Animated,
  StyleSheet,
  View,
} from 'react-native';

import type {
  OnboardingContent,
} from '../data/onboardingContent';

import {
  floatingElements,
} from '../data/floatingElements';

import {
  useFloatingAnimation,
} from '../hooks/useFloatingAnimation';

import { FloatingElement } from './FloatingElement';

type FloatingIllustrationProps = {
  content: OnboardingContent;
  width: number;
  height: number;
  slideIndex: number;
  active: boolean;
  reducedMotion?: boolean;
  progress?: Animated.AnimatedInterpolation<number>;
};

export function FloatingIllustration({
  content,
  width,
  height,
  slideIndex,
  active,
  reducedMotion = false,
  progress,
}: FloatingIllustrationProps) {

  // Background reference for native glass blur.
  const blurTargetRef =
    useRef<ComponentRef<typeof View>>(null);

  // Main illustration entrance and floating animation.
  const animation = useFloatingAnimation({
    active,
    reducedMotion,

    entranceDistance: 65,
    entranceDuration: 900,
    entranceDelay: 0,

    floatAmplitude: 5,
    floatDuration: 5500,

    rotation: 0,
  });

  // Floating icons for the current onboarding screen.
  const elements =
    floatingElements[content.id] ?? [];

  // Scroll-driven parallax.
  const translateX =
    progress && !reducedMotion
      ? progress.interpolate({
          inputRange: [
            slideIndex - 1,
            slideIndex,
            slideIndex + 1,
          ],

          outputRange: [18, 0, -18],

          extrapolate: 'clamp',
        })
      : 0;

  return (
    <View
      style={[
        styles.container,
        { width, height },
      ]}
    >
      {/* ========================================
          BACKGROUND BLUR TARGET
          ======================================== */}

      <BlurTargetView
        ref={blurTargetRef}
        style={styles.blurTarget}
      >

        {/* Mint background accent */}

        <View
          pointerEvents="none"
          style={styles.mintGlow}
        />

        {/* Blue background accent */}

        <View
          pointerEvents="none"
          style={styles.blueGlow}
        />

        {/* Secondary background accent */}

        <View
          pointerEvents="none"
          style={styles.secondaryGlow}
        />

        {/* ======================================
            MAIN CHARACTER ILLUSTRATION
            ====================================== */}

        <Animated.View
          style={[
            styles.mainIllustration,
            {
              opacity: animation.opacity,

              transform: [
                {
                  translateX,
                },

                {
                  translateY: animation.translateY,
                },

                {
                  scale: animation.scale,
                },
              ],
            },
          ]}
        >
          <Image
            source={content.image}
            style={styles.image}
            contentFit="contain"
            transition={0}
            accessible={false}
          />
        </Animated.View>

      </BlurTargetView>

      {/* ========================================
          FLOATING GLASS ICONS
          ======================================== */}

      {elements.map((config) => (
        <FloatingElement
          key={config.id}

          config={config}

          width={width}
          height={height}

          slideIndex={slideIndex}
          active={active}

          reducedMotion={reducedMotion}

          progress={progress}

          blurTarget={blurTargetRef}
        />
      ))}

    </View>
  );
}

const styles = StyleSheet.create({

  // Main illustration container.

  container: {
    position: 'relative',

    alignItems: 'center',
    justifyContent: 'center',

    overflow: 'hidden',
  },

  // Native background blur target.

  blurTarget: {
    ...StyleSheet.absoluteFill,

    alignItems: 'center',
    justifyContent: 'center',
  },

  // Primary mint background accent.

  mintGlow: {
    position: 'absolute',

    width: '62%',
    height: '62%',

    top: '4%',
    left: '2%',

    borderRadius: 999,

    backgroundColor:
      'rgba(177, 216, 203, 0.30)',
  },

  // Secondary blue background accent.

  blueGlow: {
    position: 'absolute',

    width: '50%',
    height: '50%',

    right: '0%',
    bottom: '5%',

    borderRadius: 999,

    backgroundColor:
      'rgba(32, 114, 180, 0.10)',
  },

  // Additional teal background accent.

  secondaryGlow: {
    position: 'absolute',

    width: '32%',
    height: '32%',

    left: '0%',
    bottom: '3%',

    borderRadius: 999,

    backgroundColor:
      'rgba(11, 182, 170, 0.09)',
  },

  // Main character wrapper.

  mainIllustration: {
    width: '76%',
    height: '90%',

    alignItems: 'center',
    justifyContent: 'center',
  },

  // Main character image.

  image: {
    width: '100%',
    height: '100%',
  },

});
