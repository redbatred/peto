import React from 'react';
import { Pressable, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import {
  BaseButtonProps,
  ButtonBody,
  buttonStyles,
  getButtonHeight,
} from './_shared';

/**
 * Secondary action. Subtle filled (light mode) / outlined (dark mode) look,
 * teal text. Use for non-dominant choices that still matter.
 */
export const SecondaryButton: React.FC<BaseButtonProps> = ({
  label,
  size = 'md',
  loading,
  leftIcon,
  rightIcon,
  fullWidth,
  disabled,
  style,
  ...rest
}) => {
  const theme = useTheme();
  const variant = theme.tokens.button.secondary;

  const baseStyle: ViewStyle = {
    height: getButtonHeight(size),
    width: fullWidth ? '100%' : undefined,
    opacity: disabled ? 0.5 : 1,
    ...(disabled ? variant.containerDisabled : variant.container),
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      style={({ pressed }) => [
        buttonStyles.base,
        baseStyle,
        pressed && !disabled ? variant.containerPressed : null,
        style,
      ]}
      {...rest}
    >
      <ButtonBody
        label={label}
        loading={loading}
        textColor={disabled ? variant.labelColorDisabled : variant.labelColor}
        leftIcon={leftIcon}
        rightIcon={rightIcon}
      />
    </Pressable>
  );
};
