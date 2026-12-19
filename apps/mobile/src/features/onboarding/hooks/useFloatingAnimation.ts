
import { useEffect, useRef } from 'react';

import {
  Animated,
  Easing,
} from 'react-native';

type FloatingAnimationOptions = {
  active: boolean;
  reducedMotion?: boolean;

  entranceDistance?: number;
  entranceDuration?: number;
  entranceDelay?: number;

  floatAmplitude?: number;
  floatDuration?: number;

  rotation?: number;
};

export function useFloatingAnimation({
  active,
  reducedMotion = false,

  entranceDistance = 100,
  entranceDuration = 850,
  entranceDelay = 0,

  floatAmplitude = 10,
  floatDuration = 4000,

  rotation = 3,
}: FloatingAnimationOptions) {
  const entrance = useRef(
    new Animated.Value(0),
  ).current;

  const floating = useRef(
    new Animated.Value(0),
  ).current;

  useEffect(() => {
    let cancelled = false;

    entrance.stopAnimation();
    floating.stopAnimation();

    entrance.setValue(reducedMotion ? 1 : 0);
    floating.setValue(0);

    if (reducedMotion || !active) {
      return;
    }

    // Continuous floating animation.
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floating, {
          toValue: 1,
          duration: floatDuration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),

        Animated.timing(floating, {
          toValue: 0,
          duration: floatDuration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );

    // Entrance animation.
    const entranceAnimation = Animated.timing(
      entrance,
      {
        toValue: 1,
        duration: entranceDuration,
        delay: entranceDelay,

        easing: Easing.out(Easing.cubic),

        useNativeDriver: true,
        isInteraction: false,
      },
    );

    // Start floating only after entering.
    entranceAnimation.start(({ finished }) => {
      if (finished && !cancelled) {
        floatLoop.start();
      }
    });

    return () => {
      cancelled = true;

      entranceAnimation.stop();
      floatLoop.stop();

      entrance.stopAnimation();
      floating.stopAnimation();
    };
  }, [
    active,
    reducedMotion,
    entrance,
    floating,
    entranceDuration,
    entranceDelay,
    floatDuration,
  ]);

  const entranceTranslateY = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [entranceDistance, 0],
  });

  const entranceScale = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });

  const floatTranslateY = floating.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -floatAmplitude],
  });

  const floatRotation = floating.interpolate({
    inputRange: [0, 1],
    outputRange: [
      '0deg',
      `${rotation}deg`,
    ],
  });

  const translateY = Animated.add(
    entranceTranslateY,
    floatTranslateY,
  );

  return {
    opacity: reducedMotion ? 1 : entrance,

    translateY: reducedMotion
      ? 0
      : translateY,

    scale: reducedMotion
      ? 1
      : entranceScale,

    rotate: reducedMotion
      ? '0deg'
      : floatRotation,
  };
}
