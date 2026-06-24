import React from 'react';
import { View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

/**
 * Read-only star rating. `compact` shows a single star + the score (for cards);
 * otherwise it renders five stars filled to the rating (for detail pages).
 */
export const RatingStars: React.FC<{
  rating: number;
  count?: number;
  size?: number;
  compact?: boolean;
}> = ({ rating, count, size = 13, compact }) => {
  const theme = useTheme();

  if (compact) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <FontAwesome5 name="star" solid size={size} color={theme.colors.warning} />
        <AppText variant="caption" style={{ fontWeight: '700' }}>{rating.toFixed(1)}</AppText>
        {count != null ? <AppText variant="caption" color="tertiary">({count})</AppText> : null}
      </View>
    );
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <FontAwesome5
          key={s}
          name="star"
          solid
          size={size}
          color={s <= Math.round(rating) ? theme.colors.warning : theme.colors.border}
        />
      ))}
    </View>
  );
};
