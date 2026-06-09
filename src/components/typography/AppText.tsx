import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useTheme } from '@/theme';
import { TextVariant, typography } from '@/theme/typography';

type ColorKey =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'inverse'
  | 'onPrimary'
  | 'accent'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'disabled';

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: ColorKey;
  align?: TextStyle['textAlign'];
  weight?: TextStyle['fontWeight'];
}

export const AppText: React.FC<AppTextProps> = ({
  variant = 'body',
  color = 'primary',
  align,
  weight,
  style,
  children,
  ...rest
}) => {
  const theme = useTheme();
  const variantStyle = typography.variants[variant];

  const colorValue: string = (() => {
    switch (color) {
      case 'secondary': return theme.colors.textSecondary;
      case 'tertiary':  return theme.colors.textTertiary;
      case 'inverse':   return theme.colors.textInverse;
      case 'onPrimary': return theme.colors.textOnPrimary;
      case 'accent':    return theme.colors.accent;
      case 'brand':     return theme.colors.primary;
      case 'success':   return theme.colors.success;
      case 'warning':   return theme.colors.warning;
      case 'danger':    return theme.colors.danger;
      case 'disabled':  return theme.colors.disabledText;
      case 'primary':
      default:          return theme.colors.textPrimary;
    }
  })();

  return (
    <Text
      style={[
        variantStyle,
        { color: colorValue },
        align ? { textAlign: align } : null,
        weight ? { fontWeight: weight } : null,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
};
