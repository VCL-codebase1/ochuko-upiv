import { StyleSheet, View } from 'react-native';

import { brand } from '../../../theme/brand';

type PaginationIndicatorProps = {
  count: number;
  activeIndex: number;
};

export function PaginationIndicator({
  count,
  activeIndex,
}: PaginationIndicatorProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Page ${activeIndex + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          testID={`pagination-dot-${index}`}
          style={[styles.dot, index === activeIndex && styles.activeDot]}
        />
      ))}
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
    backgroundColor: brand.colors.primary,
  },
});
