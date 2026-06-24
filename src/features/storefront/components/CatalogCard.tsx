import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Feather } from '@expo/vector-icons';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { formatMoney } from '@/utils/money';
import { useCartStore } from '../cartStore';
import type { Listing, ListingType } from '@/types';

const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = { food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A big-photo catalogue tile, food-app style: tap to open, quick-add with a pop. */
export const CatalogCard: React.FC<{ listing: Listing; width: number; onOpen: () => void }> = ({ listing, width, onOpen }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const qty = useCartStore((s) => s.lines[listing.id]?.qty ?? 0);
  const add = useCartStore((s) => s.add);
  const setQty = useCartStore((s) => s.setQty);

  const TypeIcon = TYPE_ICON[listing.type];
  const thumb = listing.media?.[0]?.url;
  const soldOut = !listing.available;

  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const quickAdd = () => {
    add(listing);
    pop.value = withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { damping: 6, stiffness: 220 }));
  };

  return (
    <Pressable onPress={onOpen} style={{ width }} accessibilityRole="button">
      <View style={[styles.photo, { width, height: width, backgroundColor: theme.colors.surface, opacity: soldOut ? 0.55 : 1 }]}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={styles.center}><TypeIcon size={44} color={theme.colors.textTertiary} weight="duotone" /></View>
        )}

        {soldOut ? (
          <View style={styles.soldOut}>
            <AppText variant="caption" style={{ color: '#fff', fontWeight: '800' }}>{t('storefront.soldOut')}</AppText>
          </View>
        ) : qty === 0 ? (
          <AnimatedPressable
            onPress={quickAdd}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('storefront.addToCart', { name: listing.name })}
            style={[styles.addBtn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }, popStyle]}
          >
            <Feather name="plus" size={20} color="#fff" />
          </AnimatedPressable>
        ) : (
          <View style={[styles.stepper, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
            <Pressable onPress={() => setQty(listing.id, qty - 1)} hitSlop={6} style={styles.stepBtn}>
              <Feather name={qty === 1 ? 'trash-2' : 'minus'} size={15} color="#fff" />
            </Pressable>
            <AppText variant="bodySm" style={{ color: '#fff', fontWeight: '800', minWidth: 14, textAlign: 'center' }}>{qty}</AppText>
            <Pressable onPress={() => add(listing)} hitSlop={6} style={styles.stepBtn}>
              <Feather name="plus" size={15} color="#fff" />
            </Pressable>
          </View>
        )}
      </View>

      <AppText variant="bodySm" numberOfLines={2} style={{ marginTop: 7, fontWeight: '600', minHeight: 34 }}>{listing.name}</AppText>
      <AppText variant="bodySm" style={{ fontWeight: '800', color: theme.colors.primary }}>{formatMoney(listing.priceCents, listing.currency)}</AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  photo: { borderRadius: 18, overflow: 'hidden', position: 'relative' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    position: 'absolute', right: 8, bottom: 8, width: 38, height: 38, borderRadius: 19, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#0D1B2A', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 5,
  },
  stepper: {
    position: 'absolute', right: 8, bottom: 8, height: 38, borderRadius: 19, borderWidth: 2,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 4,
  },
  stepBtn: { width: 24, height: 38, alignItems: 'center', justifyContent: 'center' },
  soldOut: { position: 'absolute', left: 8, top: 8, backgroundColor: 'rgba(13,27,42,0.78)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
});
