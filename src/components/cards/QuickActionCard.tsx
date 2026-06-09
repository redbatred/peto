import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/spacing';
import { QuickActionTone } from '@/utils/toneUtils';
import { AppText } from '../typography/AppText';

// Re-export so consumers can import QuickActionTone from either location.
export type { QuickActionTone };

interface QuickActionCardProps {
  label: string;
  icon: React.ReactNode;
  onPress?: () => void;
  tone?: QuickActionTone;
  style?: ViewStyle;
}

/**
 * Compact action tile used in the Home dashboard grid.
 * Note: the caller is responsible for setting the icon color to match the tone.
 * Use `resolveToneColors(tone, theme).fg` from `@/utils/toneUtils` for consistency.
 */
export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  label,
  icon,
  onPress,
  tone = 'primary',
  style,
}) => {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.tile,
        {
          backgroundColor: theme.colors.card,
          borderRadius: theme.radii.xl,
          borderWidth: theme.mode === 'dark' ? 1 : 0,
          borderColor: theme.colors.border,
        },
        pressed ? { opacity: 0.92, transform: [{ scale: 0.99 }] } : null,
        style,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { borderRadius: theme.radii.lg },
        ]}
      >
        {icon}
      </View>
      <AppText variant="label" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 110,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  iconWrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
