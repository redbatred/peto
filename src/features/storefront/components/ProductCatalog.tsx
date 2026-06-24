import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { CatalogCard } from './CatalogCard';
import type { Listing, ListingType } from '@/types';

const TYPE_LABEL: Record<ListingType, string> = {
  food: 'business.listingsTypeFood', item: 'business.listingsTypeItem', pet: 'business.listingsTypePet',
};

/**
 * A food-app style product catalogue: products grouped into category sections,
 * each a 2-up grid of big-photo cards. Reusable for any seller (food / items / pets).
 */
export const ProductCatalog: React.FC<{ listings: Listing[]; onOpen: (l: Listing) => void }> = ({ listings, onOpen }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [w, setW] = useState(0);
  const cardW = w > 0 ? (w - 14) / 2 : 0;

  const groups = useMemo<[string, Listing[]][]>(() => {
    const map = new Map<string, Listing[]>();
    listings.forEach((l) => {
      const key = l.category?.trim() ? l.category.trim() : `@${l.type}`;
      const arr = map.get(key) ?? [];
      arr.push(l);
      map.set(key, arr);
    });
    return Array.from(map.entries());
  }, [listings]);

  return (
    <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {cardW > 0 && groups.map(([key, items]) => {
        const label = key.startsWith('@') ? t(TYPE_LABEL[key.slice(1) as ListingType]) : key.replace(/-/g, ' ');
        return (
          <View key={key} style={{ marginBottom: theme.spacing.lg }}>
            <AppText variant="h3" style={{ marginBottom: 12, textTransform: 'capitalize' }}>{label}</AppText>
            <View style={styles.grid}>
              {items.map((l) => (
                <CatalogCard key={l.id} listing={l} width={cardW} onOpen={() => onOpen(l)} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
});
