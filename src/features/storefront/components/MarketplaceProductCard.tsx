import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { RatingStars } from '@/components/feedback/RatingStars';
import { formatMoney } from '@/utils/money';
import { useCartStore } from '../cartStore';
import type { MarketplaceListing, ListingType } from '@/types';

const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = {
  food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon,
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const MarketplaceProductCard: React.FC<{ listing: MarketplaceListing; onPress: () => void }> = ({ listing, onPress }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const TypeIcon = TYPE_ICON[listing.type];
  const thumb = listing.media?.[0]?.url;
  const store = listing.clinic?.name;

  const qty = useCartStore((s) => s.lines[listing.id]?.qty ?? 0);
  const add = useCartStore((s) => s.add);
  const setQty = useCartStore((s) => s.setQty);

  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const quickAdd = () => {
    add(listing);
    pop.value = withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 220 }));
  };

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
          <View style={styles.priceRow}>
            <AppText variant="bodySm" style={{ fontWeight: '700', color: theme.colors.primary }}>
              {formatMoney(listing.priceCents, listing.currency)}
            </AppText>
            {listing.reviewCount ? <RatingStars rating={listing.rating ?? 0} count={listing.reviewCount} compact /> : null}
            {listing.stock != null && listing.stock > 0 && listing.stock <= 3 ? (
              <AppText variant="caption" style={{ color: theme.colors.warning, fontWeight: '700' }}>
                {t('storefront.onlyLeft', { count: listing.stock })}
              </AppText>
            ) : null}
          </View>
        </View>

        {/* Quick add right on the list, no need to open the product */}
        {qty === 0 ? (
          <AnimatedPressable
            onPress={quickAdd}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('storefront.addToCart', { name: listing.name })}
            style={[styles.addBtn, { backgroundColor: theme.colors.primary }, popStyle]}
          >
            <Feather name="plus" size={20} color="#fff" />
          </AnimatedPressable>
        ) : (
          <View style={[styles.stepper, { backgroundColor: theme.colors.primary }]}>
            <Pressable onPress={() => setQty(listing.id, qty - 1)} hitSlop={6} style={styles.stepBtn}>
              <Feather name={qty === 1 ? 'trash-2' : 'minus'} size={14} color="#fff" />
            </Pressable>
            <AppText variant="bodySm" style={{ color: '#fff', fontWeight: '800', minWidth: 14, textAlign: 'center' }}>{qty}</AppText>
            <Pressable onPress={() => add(listing)} hitSlop={6} style={styles.stepBtn}>
              <Feather name="plus" size={14} color="#fff" />
            </Pressable>
          </View>
        )}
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
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 6, height: 36 },
  stepBtn: { width: 26, height: 36, alignItems: 'center', justifyContent: 'center' },
});
