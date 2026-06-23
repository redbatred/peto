import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';

interface BusinessStatCardProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  /** Icon + value color (the stat's tone). */
  color: string;
  value: string;
  label: string;
  /** Card width. Defaults to 160 (the Customers card width). */
  width?: number;
  /** Optional secondary line under the label (e.g. on the Dashboard). */
  sub?: string;
  /** Optional footer link (e.g. "View all" on the Dashboard). */
  linkLabel?: string;
  onPress?: () => void;
}

/**
 * The single stat card used across the business app (Dashboard, Profile,
 * Customers, Pets): icon on the left, number on the right, label underneath.
 * One component so they always look identical.
 */
export const BusinessStatCard: React.FC<BusinessStatCardProps> = ({
  icon,
  color,
  value,
  label,
  width = 160,
  sub,
  linkLabel,
  onPress,
}) => {
  const theme = useTheme();

  return (
    <Card padded={false} style={[styles.card, { width }]}>
      <View style={styles.row}>
        <View style={styles.iconBox}>
          <Feather name={icon} size={16} color={color} />
        </View>
        {/* Shrink + auto-scale so large/long amounts stay inside the card instead
            of overflowing its width. */}
        <AppText
          variant="h3"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={{ color, marginLeft: 10, flexShrink: 1 }}
        >
          {value}
        </AppText>
      </View>
      <AppText variant="caption" color="secondary" numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
      {sub ? (
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {sub}
        </AppText>
      ) : null}
      {linkLabel && onPress ? (
        <Pressable style={styles.link} onPress={onPress}>
          <AppText variant="label" color="brand">
            {linkLabel}
          </AppText>
          <Feather name="arrow-right" size={12} color={color} />
        </Pressable>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    marginTop: 6,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
});
