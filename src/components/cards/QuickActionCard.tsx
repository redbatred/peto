import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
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
  const { width } = useWindowDimensions();

  // Scale the icon (and its bubble) with screen width so a multi-up grid stays
  // balanced on small phones. Clamped: never larger than the design size, never
  // so small it disappears. The label is handled separately (auto-shrink).
  const scale = Math.min(1, Math.max(0.8, width / 390));
  const iconBox = Math.round(48 * scale);
  const scaledIcon = React.isValidElement(icon)
    ? React.cloneElement(icon as React.ReactElement<{ size?: number }>, {
        size: Math.round(((icon as React.ReactElement<{ size?: number }>).props.size ?? 22) * scale),
      })
    : icon;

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
          { width: iconBox, height: iconBox, borderRadius: theme.radii.lg },
        ]}
      >
        {scaledIcon}
      </View>
      {/* One line, auto-shrinks to fit the tile so multi-word labels never break
          mid-phrase across lines. */}
      <AppText
        variant="label"
        align="center"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={styles.label}
      >
        {label}
      </AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 104,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    width: '100%',
  },
});
