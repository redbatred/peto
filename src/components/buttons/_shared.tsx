import React from 'react';
import {
  ActivityIndicator,
  PressableProps,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { AppText } from '../typography/AppText';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface BaseButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export const getButtonHeight = (size: ButtonSize) =>
  size === 'sm' ? 38 : size === 'md' ? 48 : 56;

export const buttonStyles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
});

/**
 * Internal helper used by Primary/Secondary buttons to avoid duplicating
 * layout, pressed states, and loading handling.
 */
export const ButtonBody: React.FC<{
  label: string;
  loading?: boolean;
  textColor: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}> = ({ label, loading, textColor, leftIcon, rightIcon }) => {
  if (loading) {
    return <ActivityIndicator color={textColor} />;
  }
  return (
    <>
      {leftIcon ? <View>{leftIcon}</View> : null}
      <AppText variant="button" numberOfLines={1} adjustsFontSizeToFit style={{ color: textColor, flexShrink: 1 }}>
        {label}
      </AppText>
      {rightIcon ? <View>{rightIcon}</View> : null}
    </>
  );
};
