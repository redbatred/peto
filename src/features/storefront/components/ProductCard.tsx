import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { formatMoney } from '@/utils/money';
import { useCartStore } from '../cartStore';
import type { Listing, ListingType } from '@/types';

const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = {
  food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon,
};
const TYPE_LABEL: Record<ListingType, string> = {
  food: 'business.listingsTypeFood', item: 'business.listingsTypeItem', pet: 'business.listingsTypePet',
};

export const ProductCard: React.FC<{ listing: Listing }> = ({ listing }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const qty = useCartStore((s) => s.lines[listing.id]?.qty ?? 0);
  const add = useCartStore((s) => s.add);
  const setQty = useCartStore((s) => s.setQty);

  const TypeIcon = TYPE_ICON[listing.type];
  const thumb = listing.media?.[0]?.url;

  return (
    <Card padded={false}>
      <View style={styles.row}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.thumb} />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <TypeIcon size={26} color={theme.colors.textTertiary} weight="duotone" />
          </View>
        )}

        <View style={styles.info}>
          <AppText variant="h4" numberOfLines={1}>{listing.name}</AppText>
          <AppText variant="caption" color="secondary" numberOfLines={1} style={{ textTransform: 'capitalize' }}>
            {t(TYPE_LABEL[listing.type])}{listing.category ? ` · ${listing.category}` : ''}
          </AppText>
          {listing.description ? (
            <AppText variant="caption" color="tertiary" numberOfLines={1}>{listing.description}</AppText>
          ) : null}
          <AppText variant="bodySm" style={{ marginTop: 3, fontWeight: '700', color: theme.colors.primary }}>
            {formatMoney(listing.priceCents, listing.currency)}
          </AppText>
        </View>

        {qty === 0 ? (
          <Pressable
            onPress={() => add(listing)}
            accessibilityRole="button"
            accessibilityLabel={t('storefront.addToCart', { name: listing.name })}
            style={[styles.addBtn, { backgroundColor: theme.colors.primary }]}
            hitSlop={6}
          >
            <Feather name="plus" size={18} color="#fff" />
          </Pressable>
        ) : (
          <View style={[styles.stepper, { borderColor: theme.colors.border }]}>
            <Pressable onPress={() => setQty(listing.id, qty - 1)} hitSlop={6} style={styles.stepBtn}>
              <Feather name="minus" size={16} color={theme.colors.primary} />
            </Pressable>
            <AppText variant="bodySm" style={{ fontWeight: '700', minWidth: 16, textAlign: 'center' }}>{qty}</AppText>
            <Pressable onPress={() => add(listing)} hitSlop={6} style={styles.stepBtn}>
              <Feather name="plus" size={16} color={theme.colors.primary} />
            </Pressable>
          </View>
        )}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 56, height: 56, borderRadius: 14 },
  thumbPlaceholder: { width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 2 },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, height: 38 },
  stepBtn: { width: 26, height: 38, alignItems: 'center', justifyContent: 'center' },
});
