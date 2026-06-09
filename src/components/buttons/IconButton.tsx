import React from 'react';
import { Pressable, PressableProps, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export type IconButtonVariant = 'ghost' | 'soft' | 'solid';
export type IconButtonSize = 'sm' | 'md' | 'lg';

interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  icon: React.ReactNode;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  tone?: 'primary' | 'secondary' | 'accent' | 'neutral';
  style?: ViewStyle;
  accessibilityLabel: string;
}

const sizeMap: Record<IconButtonSize, number> = { sm: 36, md: 44, lg: 52 };

export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  variant = 'ghost',
  size = 'md',
  tone = 'primary',
  style,
  accessibilityLabel,
  disabled,
  ...rest
}) => {
  const theme = useTheme();
  const dim = sizeMap[size];

  const toneColor = (() => {
    switch (tone) {
      case 'secondary':
        return theme.colors.secondary;
      case 'accent':
        return theme.colors.accent;
      case 'neutral':
        return theme.colors.textSecondary;
      case 'primary':
      default:
        return theme.colors.primary;
    }
  })();

  const toneSoft = (() => {
    switch (tone) {
      case 'secondary':
        return theme.colors.secondarySoft;
      case 'accent':
        return theme.colors.accentSoft;
      case 'neutral':
        return theme.colors.surface;
      case 'primary':
      default:
        return theme.colors.primarySoft;
    }
  })();

  const baseStyle: ViewStyle = {
    width: dim,
    height: dim,
    borderRadius: theme.radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor:
      variant === 'solid'
        ? toneColor
        : variant === 'soft'
          ? toneSoft
          : 'transparent',
    opacity: disabled ? 0.4 : 1,
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      style={({ pressed }) => [
        baseStyle,
        pressed ? { opacity: 0.7 } : null,
        style,
      ]}
      hitSlop={6}
      {...rest}
    >
      {icon}
    </Pressable>
  );
};
