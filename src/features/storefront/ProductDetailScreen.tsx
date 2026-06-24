import React, { useState } from 'react';
import { Dimensions, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { showToast } from '@/components/feedback/toastStore';
import { RatingStars } from '@/components/feedback/RatingStars';
import { formatMoney } from '@/utils/money';
import { useCartStore } from './cartStore';
import { ProductReviews } from './components/ProductReviews';
import { useListing } from './hooks';
import type { ListingType } from '@/types';

const SCREEN_W = Dimensions.get('window').width;
const HERO_H = Math.round(SCREEN_W * 0.82);
const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = { food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon };
const TYPE_LABEL: Record<ListingType, string> = { food: 'business.listingsTypeFood', item: 'business.listingsTypeItem', pet: 'business.listingsTypePet' };

export const ProductDetailScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: listing, isLoading } = useListing(String(id));

  const setLine = useCartStore((s) => s.setLine);
  const existing = useCartStore((s) => s.lines[String(id)]?.qty ?? 0);
  const [qty, setQty] = useState(1);
  const [page, setPage] = useState(0);

  if (isLoading || !listing) return <LoadingState />;

  const media = (listing.media ?? []).filter((m) => m.type === 'image');
  const TypeIcon = TYPE_ICON[listing.type];
  const attrs = listing.attributes ?? [];
  const soldOut = !listing.available;

  const onAdd = () => {
    setLine(listing, existing + qty);
    showToast({ title: t('storefront.added'), message: listing.name, icon: 'check-circle', accent: 'success' });
    goBack(router);
  };

  return (
    <ScreenContainer padded={false} bottomSafe={false}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Hero gallery */}
        <View style={[styles.hero, { backgroundColor: theme.colors.surface }]}>
          {media.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / SCREEN_W))}
            >
              {media.map((m, i) => (
                <Image key={i} source={{ uri: m.url }} style={{ width: SCREEN_W, height: HERO_H }} resizeMode="cover" />
              ))}
            </ScrollView>
          ) : (
            <View style={styles.heroPlaceholder}><TypeIcon size={80} color={theme.colors.textTertiary} weight="duotone" /></View>
          )}

          {media.length > 1 ? (
            <View style={styles.dots}>
              {media.map((_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.5)', width: i === page ? 18 : 6 }]} />
              ))}
            </View>
          ) : null}

          <Pressable onPress={() => goBack(router)} hitSlop={8} style={[styles.backBtn, { top: insets.top + 8 }]}>
            <Feather name="arrow-left" size={20} color="#0D1B2A" />
          </Pressable>
        </View>

        {/* Body */}
        <View style={[styles.body, { backgroundColor: theme.colors.background }]}>
          <View style={styles.chipsRow}>
            <View style={[styles.chip, { backgroundColor: theme.colors.primarySoft }]}>
              <TypeIcon size={13} color={theme.colors.primary} weight="fill" />
              <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>{t(TYPE_LABEL[listing.type])}</AppText>
            </View>
            {listing.category ? (
              <View style={[styles.chip, { backgroundColor: theme.colors.surface }]}>
                <AppText variant="caption" color="secondary" style={{ textTransform: 'capitalize' }}>{listing.category.replace(/-/g, ' ')}</AppText>
              </View>
            ) : null}
          </View>

          <AppText variant="h1" style={{ marginTop: 10 }}>{listing.name}</AppText>
          <AppText variant="h2" style={{ marginTop: 4, color: theme.colors.primary }}>{formatMoney(listing.priceCents, listing.currency)}</AppText>
          {listing.reviewCount ? (
            <View style={{ marginTop: 8 }}>
              <RatingStars rating={listing.rating ?? 0} count={listing.reviewCount} compact size={14} />
            </View>
          ) : null}

          {listing.clinic?.name ? (
            <Pressable onPress={() => listing.clinic && router.push(`/clinic/${listing.clinic.id}` as never)} style={styles.storeRow}>
              <Feather name="shopping-bag" size={14} color={theme.colors.textSecondary} />
              <AppText variant="bodySm" color="secondary">{t('storefront.fromStore', { store: listing.clinic.name })}</AppText>
              <Feather name="chevron-right" size={14} color={theme.colors.textTertiary} />
            </Pressable>
          ) : null}

          {listing.description ? (
            <View style={{ marginTop: 20 }}>
              <AppText variant="label" style={{ marginBottom: 6 }}>{t('storefront.description')}</AppText>
              <AppText variant="body" color="secondary" style={{ lineHeight: 22 }}>{listing.description}</AppText>
            </View>
          ) : null}

          {attrs.length > 0 ? (
            <View style={{ marginTop: 20 }}>
              <AppText variant="label" style={{ marginBottom: 8 }}>{t('storefront.details')}</AppText>
              <View style={[styles.detailsCard, { borderColor: theme.colors.border }]}>
                {attrs.map((a, i) => (
                  <View key={i} style={[styles.detailRow, i > 0 && { borderTopColor: theme.colors.divider, borderTopWidth: 1 }]}>
                    <AppText variant="bodySm" color="secondary" style={{ flex: 1 }}>{a.label}</AppText>
                    <AppText variant="bodySm" style={{ fontWeight: '600', flex: 1.4, textAlign: 'right' }}>{a.value}</AppText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <ProductReviews listingId={listing.id} rating={listing.rating ?? 0} reviewCount={listing.reviewCount ?? 0} />
        </View>
      </ScrollView>

      {/* Sticky add bar */}
      <View style={[styles.addBar, { backgroundColor: theme.colors.card, borderTopColor: theme.colors.border, paddingBottom: insets.bottom + 12 }]}>
        {soldOut ? (
          <View style={styles.soldOutBar}>
            <AppText variant="body" color="secondary" style={{ fontWeight: '700' }}>{t('storefront.soldOut')}</AppText>
          </View>
        ) : (
          <>
            <View style={[styles.qtyStepper, { borderColor: theme.colors.border }]}>
              <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} hitSlop={6} style={styles.qtyBtn}>
                <Feather name="minus" size={18} color={qty <= 1 ? theme.colors.textTertiary : theme.colors.primary} />
              </Pressable>
              <AppText variant="body" style={{ fontWeight: '800', minWidth: 22, textAlign: 'center' }}>{qty}</AppText>
              <Pressable onPress={() => setQty((q) => q + 1)} hitSlop={6} style={styles.qtyBtn}>
                <Feather name="plus" size={18} color={theme.colors.primary} />
              </Pressable>
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={`${t('storefront.addToCartCta')} · ${formatMoney(listing.priceCents * qty, listing.currency)}`}
                fullWidth
                leftIcon={<Feather name="shopping-cart" size={16} color="#fff" />}
                onPress={onAdd}
              />
            </View>
          </>
        )}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  hero: { width: SCREEN_W, height: HERO_H, position: 'relative' },
  heroPlaceholder: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 12, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  dot: { height: 6, borderRadius: 3 },
  backBtn: {
    position: 'absolute', left: 14, width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.95)', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  body: { padding: 20, marginTop: -20, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  storeRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 14 },
  detailsCard: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  detailRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  addBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
  qtyStepper: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 8, height: 50 },
  qtyBtn: { width: 30, height: 50, alignItems: 'center', justifyContent: 'center' },
  soldOutBar: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center' },
});
