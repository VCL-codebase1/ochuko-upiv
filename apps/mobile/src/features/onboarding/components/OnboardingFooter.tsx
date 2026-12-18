
import { memo, useMemo } from 'react';

import {
  Animated,
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import { brand } from '../../../theme/brand';

type OnboardingFooterProps = {
  activeIndex: number;
  pageCount: number;
  onContinue: () => void;
  progress: Animated.AnimatedInterpolation<number>;
  reducedMotion?: boolean;
};

export const OnboardingFooter = memo(
  function OnboardingFooter({
    activeIndex,
    pageCount,
    onContinue,
    progress,
    reducedMotion = false,
  }: OnboardingFooterProps) {

    const isLastPage =
      activeIndex === pageCount - 1;

    // Create stable pagination animations.

    const dotAnimations = useMemo(
      () =>
        Array.from(
          { length: pageCount },
          (_, index) => {

            const inputRange = [
              index - 1,
              index,
              index + 1,
            ];

            return {
              scaleX: progress.interpolate({
                inputRange,
                outputRange: [1, 3.5, 1],
                extrapolate: 'clamp',
              }),

              opacity: progress.interpolate({
                inputRange,
                outputRange: [0, 1, 0],
                extrapolate: 'clamp',
              }),
            };
          },
        ),
      [progress, pageCount],
    );

    return (
      <View style={styles.container}>

        {/* Shared animated pagination indicator */}

        <View
          style={styles.pagination}
          accessible
          accessibilityLabel={
            `Page ${activeIndex + 1} of ${pageCount}`
          }
        >
          {dotAnimations.map((animation, index) => {

            const isActive = activeIndex === index;

            const scaleX = reducedMotion
              ? isActive ? 3.5 : 1
              : animation.scaleX;

            const opacity = reducedMotion
              ? isActive ? 1 : 0
              : animation.opacity;

            return (
              <View
                key={index}
                style={styles.dotSlot}
              >

                {/* Inactive background dot */}

                <View style={styles.inactiveDot} />

                {/* Animated active indicator */}

                <Animated.View
                  style={[
                    styles.activeDot,
                    {
                      opacity,
                    //   transform: [
                    //     { scaleX },
                    //   ],
                    },
                  ]}
                />

              </View>
            );
          })}
        </View>

        {/* Persistent navigation button */}

        <Pressable
          accessibilityRole="button"

          onPress={onContinue}

          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.buttonText}>
            {isLastPage
              ? 'Get started'
              : 'Continue'}
          </Text>
        </Pressable>

      </View>
    );
  },
);

const styles = StyleSheet.create({

  container: {
    paddingHorizontal: 24,
    paddingBottom: 84,

    backgroundColor: '#ffffff',

    gap: 24,
  },

  pagination: {
    flexDirection: 'row',

    alignItems: 'center',
    justifyContent: 'center',

    gap: 4,
  },

  dotSlot: {
    width: 28,
    height: 8,

    alignItems: 'center',
    justifyContent: 'center',

    position: 'relative',
  },

  inactiveDot: {
    width: 8,
    height: 8,

    borderRadius: 999,

    backgroundColor: brand.colors.disabled,
  },

 activeDot: {
  position: 'absolute',

  width: 28,
  height: 8,

  borderRadius: 4,

  backgroundColor: brand.colors.primary,
},

  button: {
    width: '100%',

    minHeight: 56,

    borderRadius: 999,

    backgroundColor: brand.colors.primary,

    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    opacity: 0.85,
  },

  buttonText: {
    fontSize: 16,
    fontWeight: '600',

    fontFamily: 'Montserrat_600SemiBold',

    color: brand.colors.white,
  },

});
