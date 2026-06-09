import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import type { BadgeTokens } from '@/theme/tokens';
import { AppText } from '../typography/AppText';

export type BadgeTone = keyof BadgeTokens;

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  leftIcon?: React.ReactNode;
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  tone = 'primary',
  leftIcon,
  style,
}) => {
  const theme = useTheme();
  const { bg, fg } = theme.tokens.badge[tone];

  return (
    <View
      style={[
        styles.base,
        { backgroundColor: bg, borderRadius: theme.radii.pill },
        style,
      ]}
    >
      {leftIcon}
      <AppText variant="caption" style={[styles.text, { color: fg }]}>
        {label}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    textTransform: 'capitalize',
  },
});
