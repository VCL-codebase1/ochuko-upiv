import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { brand } from '../../theme/brand';
import { useTypography } from '../../theme/fonts';
type GradientButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

export function GradientButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  testID,
  style,
}: GradientButtonProps) {
  const isPrimary = variant === 'primary';
  const font = useTypography();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.primary : styles.outline,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          isPrimary ? styles.primaryLabel : styles.outlineLabel,
          disabled && styles.disabledLabel,
          font('medium'),
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: 52,
    borderRadius: brand.radius.md,
    paddingHorizontal: brand.spacing.lg,
    paddingVertical: brand.spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },

  primary: {
    backgroundColor: brand.colors.primary,
    backgroundImage: brand.gradients.horizontal,
    elevation: 3,
    shadowColor: '#071737',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },

  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: brand.colors.border,
  },

  label: {
    fontSize: brand.typography.body,
    fontWeight: '500',
    textAlign: 'center',
  },

  primaryLabel: {
    color: brand.colors.white,
  },

  outlineLabel: {
    color: brand.colors.text,
  },

  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },

  disabled: {
    backgroundImage: 'none',
    backgroundColor: brand.colors.disabled,
    elevation: 0,
    shadowOpacity: 0,
  },

  disabledLabel: {
    color: brand.colors.disabledText,
  },
});
