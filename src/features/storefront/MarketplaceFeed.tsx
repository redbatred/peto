import React from 'react';
import { FlatList, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { MarketplaceProductCard } from './components/MarketplaceProductCard';
import { useMarketplaceListings } from './hooks';
import type { ListingType } from '@/types';

/** A scrollable feed of products of one type across all stores. */
export const MarketplaceFeed: React.FC<{ type: ListingType; onOpenStore: (clinicId: string) => void }> = ({ type, onOpenStore }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { data, isLoading } = useMarketplaceListings(type);

  if (isLoading) return <LoadingState />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>
          <MarketplaceProductCard listing={item} onPress={() => item.clinic && onOpenStore(item.clinic.id)} />
        </View>
      )}
      ListEmptyComponent={
        <View style={{ paddingTop: 40 }}>
          <EmptyState
            icon={<Feather name="shopping-bag" size={28} color={theme.colors.primary} />}
            title={t('storefront.feedEmptyTitle')}
            description={t('storefront.feedEmptyBody')}
          />
        </View>
      }
      contentContainerStyle={{ paddingTop: 14, paddingBottom: 32, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    />
  );
};
