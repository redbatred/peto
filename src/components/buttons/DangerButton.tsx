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
 * Destructive CTA. Coral background, white text. Use for irreversible actions.
 */
export const DangerButton: React.FC<BaseButtonProps> = ({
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
  const variant = theme.tokens.button.danger;

  const baseStyle: ViewStyle = {
    height: getButtonHeight(size),
    width: fullWidth ? '100%' : undefined,
    opacity: disabled ? 0.55 : 1,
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