import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { EmptyState } from '@/components/feedback/EmptyState';
import { MarketplaceProductCard } from './components/MarketplaceProductCard';
import { MarketplaceFeedSkeleton } from './components/MarketplaceCardSkeleton';
import { useMarketplaceListings } from './hooks';
import type { ListingType, MarketplaceListing } from '@/types';

type SortKey = 'recommended' | 'priceLow' | 'priceHigh' | 'name';
const SORTS: { key: SortKey; labelKey: string }[] = [
  { key: 'recommended', labelKey: 'storefront.sortRecommended' },
  { key: 'priceLow', labelKey: 'storefront.sortPriceLow' },
  { key: 'priceHigh', labelKey: 'storefront.sortPriceHigh' },
  { key: 'name', labelKey: 'storefront.sortNameAz' },
];

/**
 * A scrollable feed of products of one type across all stores, with sort and a
 * per-store filter. `searchOverride` lets the screen's own (single) search bar
 * drive the filter, so we never show two search inputs at once.
 */
export const MarketplaceFeed: React.FC<{ type: ListingType; searchOverride?: string }> = ({ type, searchOverride }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading } = useMarketplaceListings(type);

  const [internalSearch, setInternalSearch] = useState('');
  const ownsSearch = searchOverride === undefined;
  const search = searchOverride ?? internalSearch;
  const [sort, setSort] = useState<SortKey>('recommended');
  const [storeId, setStoreId] = useState<string | null>(null);

  // Distinct stores present in the results, for the store filter chips.
  const stores = useMemo(() => {
    const map = new Map<string, string>();
    (data ?? []).forEach((l) => { if (l.clinic) map.set(l.clinic.id, l.clinic.name); });
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [data]);

  const visible = useMemo(() => {
    let list: MarketplaceListing[] = data ?? [];
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((l) => l.name.toLowerCase().includes(q));
    if (storeId) list = list.filter((l) => l.clinic?.id === storeId);
    const sorted = [...list];
    if (sort === 'priceLow') sorted.sort((a, b) => a.priceCents - b.priceCents);
    else if (sort === 'priceHigh') sorted.sort((a, b) => b.priceCents - a.priceCents);
    else if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    return sorted;
  }, [data, search, sort, storeId]);

  if (isLoading) return <MarketplaceFeedSkeleton />;

  const chip = (active: boolean) => [
    styles.chip,
    { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border },
  ];
  const chipText = (active: boolean) => ({ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' as const });

  const header = (
    <View style={styles.header}>
      {/* Search within this category — only when the screen isn't already
          providing a single shared search bar above. */}
      {ownsSearch ? (
        <View style={[styles.searchBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Feather name="search" size={16} color={theme.colors.textTertiary} />
          <TextInput
            value={internalSearch}
            onChangeText={setInternalSearch}
            placeholder={t('storefront.searchProducts')}
            placeholderTextColor={theme.colors.textTertiary}
            style={[styles.searchInput, { color: theme.colors.textPrimary }]}
            returnKeyType="search"
          />
          {internalSearch.length > 0 ? (
            <Pressable onPress={() => setInternalSearch('')} hitSlop={8}>
              <Feather name="x" size={16} color={theme.colors.textTertiary} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Sort */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} keyboardShouldPersistTaps="handled">
        {SORTS.map((s) => {
          const active = sort === s.key;
          return (
            <Pressable key={s.key} onPress={() => setSort(s.key)} style={chip(active)} accessibilityRole="button" accessibilityState={{ selected: active }}>
              <AppText variant="caption" style={chipText(active)}>{t(s.labelKey)}</AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Store filter (only when products span more than one store) */}
      {stores.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => setStoreId(null)} style={chip(!storeId)} accessibilityRole="button" accessibilityState={{ selected: !storeId }}>
            <AppText variant="caption" style={chipText(!storeId)}>{t('storefront.allStores')}</AppText>
          </Pressable>
          {stores.map((s) => {
            const active = storeId === s.id;
            return (
              <Pressable key={s.id} onPress={() => setStoreId(active ? null : s.id)} style={chip(active)} accessibilityRole="button" accessibilityState={{ selected: active }}>
                <AppText variant="caption" numberOfLines={1} style={chipText(active)}>{s.name}</AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {(data?.length ?? 0) > 0 ? (
        <AppText variant="caption" color="secondary" style={{ paddingHorizontal: 16, marginTop: 4 }}>
          {t('storefront.productsCount', { count: visible.length })}
        </AppText>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={visible}
      keyExtractor={(l) => l.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
          <MarketplaceProductCard listing={item} onPress={() => router.push(`/product/${item.id}` as never)} />
        </View>
      )}
      ListEmptyComponent={
        <View style={{ paddingTop: 32 }}>
          <EmptyState
            icon={<Feather name="search" size={28} color={theme.colors.primary} />}
            title={t('storefront.feedEmptyTitle')}
            description={search || storeId ? t('storefront.feedFilteredEmpty') : t('storefront.feedEmptyBody')}
          />
        </View>
      }
      contentContainerStyle={{ paddingTop: 10, paddingBottom: 32, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
};

const styles = StyleSheet.create({
  header: { gap: 10, paddingBottom: 6 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingHorizontal: 12, height: 42, borderRadius: 12, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 15, padding: 0 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, maxWidth: 200 },
});
