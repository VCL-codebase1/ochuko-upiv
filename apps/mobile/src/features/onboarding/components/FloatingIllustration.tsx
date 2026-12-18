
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

  // Floating icons for the current onboarding screen.

  const elements =
    floatingElements[content.id] ?? [];

  return (
    <View
      style={[
        styles.container,
        { width, height },
      ]}
    >

      {/* Background blur target */}

      <BlurTargetView
        ref={blurTargetRef}
        style={styles.blurTarget}
      >

        {/* Static background accents */}

        <View
          pointerEvents="none"
          style={styles.mintGlow}
        />

        <View
          pointerEvents="none"
          style={styles.blueGlow}
        />

        <View
          pointerEvents="none"
          style={styles.secondaryGlow}
        />

        {/* Static main character illustration */}

        <View style={styles.mainIllustration}>

          <Image
            source={content.image}
            style={styles.image}
            contentFit="contain"
            transition={0}
            accessible={false}
          />

        </View>

      </BlurTargetView>

      {/* Animated floating glass icons */}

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

  // Static main character wrapper.

  mainIllustration: {
    width: '86%',
    height: '100%',

    alignItems: 'center',
    justifyContent: 'center',
  },

  // Main character image.

  image: {
    width: '100%',
    height: '100%',
  },

});
