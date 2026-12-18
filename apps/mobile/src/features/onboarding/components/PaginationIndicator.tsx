
import {
  Animated,
  StyleSheet,
  View,
} from 'react-native';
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
        const isActive = index === activeIndex;

        const backgroundColor = progress
          ? progress.interpolate({
            inputRange: [
              index - 1,
              index,
              index + 1,
            ],
            outputRange: [
              brand.colors.disabled,
              brand.colors.primary,
              brand.colors.disabled,
            ],
            extrapolate: 'clamp',
          })
          : isActive
            ? brand.colors.primary
            : brand.colors.disabled;

        return (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              { backgroundColor },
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
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },

  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
});
