import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { formatMoney } from '@/utils/money';
import type { MarketplaceListing, ListingType } from '@/types';

const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = {
  food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon,
};

export const MarketplaceProductCard: React.FC<{ listing: MarketplaceListing; onPress: () => void }> = ({ listing, onPress }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const TypeIcon = TYPE_ICON[listing.type];
  const thumb = listing.media?.[0]?.url;
  const store = listing.clinic?.name;

  return (
    <Card padded={false} onPress={onPress}>
      <View style={styles.row}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.thumb} />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <TypeIcon size={28} color={theme.colors.textTertiary} weight="duotone" />
          </View>
        )}
        <View style={styles.info}>
          <AppText variant="h4" numberOfLines={1}>{listing.name}</AppText>
          {store ? (
            <View style={styles.storeRow}>
              <Feather name="shopping-bag" size={12} color={theme.colors.textSecondary} />
              <AppText variant="caption" color="secondary" numberOfLines={1} style={{ flex: 1 }}>
                {store}{listing.clinic?.city ? ` · ${listing.clinic.city}` : ''}
              </AppText>
            </View>
          ) : null}
          <AppText variant="bodySm" style={{ marginTop: 2, fontWeight: '700', color: theme.colors.primary }}>
            {formatMoney(listing.priceCents, listing.currency)}
          </AppText>
        </View>
        <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 60, height: 60, borderRadius: 14 },
  thumbPlaceholder: { width: 60, height: 60, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  storeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
