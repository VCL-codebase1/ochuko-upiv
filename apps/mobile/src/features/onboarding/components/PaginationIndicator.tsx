import { Animated, StyleSheet, View } from 'react-native';

import { brand } from '../../../theme/brand';

type PaginationIndicatorProps = {
  count: number;
  activeIndex: number;
  progress?: Animated.AnimatedInterpolation<number>;
};

export function PaginationIndicator({
  count,
  activeIndex,
  progress,
}: PaginationIndicatorProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Page ${activeIndex + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, index) => {
        const opacity = progress?.interpolate({
          inputRange: [index - 1, index, index + 1],
          outputRange: [0.45, 1, 0.45],
          extrapolate: 'clamp',
        });

        return (
          <Animated.View
            key={index}
            testID={`pagination-dot-${index}`}
            style={[
              styles.dot,
              index === activeIndex && styles.activeDot,
              opacity !== undefined && { opacity },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },

  dot: {
    width: 8,
    height: 8,
    borderRadius: brand.radius.full,
    backgroundColor: brand.colors.accent,
  },

  activeDot: {
    width: 24,
    backgroundColor: brand.colors.activeMode,
  },
});
