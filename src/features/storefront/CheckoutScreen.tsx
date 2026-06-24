import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { SegmentedSelector } from './components/SegmentedSelector';
import { DeliveryAddressPicker, addressLine } from './components/DeliveryAddressPicker';
import type { SavedAddress } from '@/types';
import { showToast } from '@/components/feedback/toastStore';
import { formatMoney } from '@/utils/money';
import { useCartStore, cartTotal } from './cartStore';
import { useClinic } from '@/features/clinics/hooks/useClinic';
import { usePlaceOrder } from './hooks';

export const CheckoutScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();

  const clinicId = useCartStore((s) => s.clinicId);
  const lines = useCartStore((s) => s.lines);
  const setQty = useCartStore((s) => s.setQty);
  const clear = useCartStore((s) => s.clear);
  const total = useCartStore(cartTotal);
  const { clinic: store } = useClinic(clinicId ?? '');
  const placeOrder = usePlaceOrder();

  const [note, setNote] = useState('');
  const [fulfillment, setFulfillment] = useState<'pickup' | 'delivery'>('pickup');
  const [deliveryAddr, setDeliveryAddr] = useState<SavedAddress | null>(null);
  const [payment, setPayment] = useState<'cash' | 'card'>('cash');
  const [addressError, setAddressError] = useState<string | undefined>();
  const entries = Object.values(lines);
  const currency = entries[0]?.listing.currency ?? 'ALL';

  // Store delivery settings (only apply to delivery orders).
  const isDelivery = fulfillment === 'delivery';
  const deliveryFee = isDelivery ? (store?.deliveryFeeCents ?? 0) : 0;
  const minOrder = store?.minOrderCents ?? 0;
  const eta = store?.deliveryEtaMinutes ?? 0;
  const belowMin = isDelivery && minOrder > 0 && total < minOrder;
  const grandTotal = total + deliveryFee;

  const submit = () => {
    if (!clinicId || entries.length === 0 || belowMin) return;
    if (fulfillment === 'delivery' && !deliveryAddr) {
      setAddressError(t('storefront.addressRequired'));
      return;
    }
    placeOrder.mutate(
      {
        clinicId,
        items: entries.map((l) => ({ listingId: l.listing.id, qty: l.qty })),
        fulfillment,
        deliveryAddress: fulfillment === 'delivery' && deliveryAddr ? addressLine(deliveryAddr) : undefined,
        deliveryLat: fulfillment === 'delivery' ? deliveryAddr?.latitude : undefined,
        deliveryLng: fulfillment === 'delivery' ? deliveryAddr?.longitude : undefined,
        paymentMethod: payment,
        note: note.trim() || undefined,
      },
      {
        onSuccess: (order) => {
          clear();
          showToast({ title: t('storefront.orderPlacedTitle'), message: t('storefront.orderPlacedBody'), icon: 'check-circle', accent: 'success' });
          router.replace(`/order/${order.id}` as never);
        },
        onError: (err: unknown) => {
          const msg = err instanceof Error && err.message ? err.message : t('storefront.orderFailed');
          showToast({ title: t('storefront.orderFailed'), message: msg, icon: 'x-circle', accent: 'danger' });
        },
      },
    );
  };

  return (
    <ScreenContainer padded={false} keyboardAvoiding>
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <Pressable onPress={() => goBack(router)} hitSlop={8} style={styles.back}>
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </Pressable>
        <AppText variant="h3">{t('storefront.checkoutTitle')}</AppText>
        <View style={{ width: 22 }} />
      </View>

      {entries.length === 0 ? (
        <EmptyState title={t('storefront.cartEmptyTitle')} description={t('storefront.cartEmptyBody')} />
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            {entries.map((l) => (
              <Card key={l.listing.id} padded={false}>
                <View style={styles.line}>
                  {l.listing.media?.[0]?.url ? (
                    <Image source={{ uri: l.listing.media[0].url }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center' }]}>
                      <Feather name="shopping-bag" size={18} color={theme.colors.textTertiary} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <AppText variant="bodySm" style={{ fontWeight: '700' }} numberOfLines={1}>{l.listing.name}</AppText>
                    <AppText variant="caption" color="secondary">{formatMoney(l.listing.priceCents, currency)}</AppText>
                  </View>
                  <View style={[styles.stepper, { borderColor: theme.colors.border }]}>
                    <Pressable onPress={() => setQty(l.listing.id, l.qty - 1)} hitSlop={6} style={styles.stepBtn}>
                      <Feather name={l.qty === 1 ? 'trash-2' : 'minus'} size={15} color={l.qty === 1 ? theme.colors.danger : theme.colors.primary} />
                    </Pressable>
                    <AppText variant="bodySm" style={{ fontWeight: '700', minWidth: 16, textAlign: 'center' }}>{l.qty}</AppText>
                    <Pressable onPress={() => setQty(l.listing.id, l.qty + 1)} hitSlop={6} style={styles.stepBtn}>
                      <Feather name="plus" size={15} color={theme.colors.primary} />
                    </Pressable>
                  </View>
                  <AppText variant="bodySm" style={{ fontWeight: '700', minWidth: 64, textAlign: 'right' }}>
                    {formatMoney(l.listing.priceCents * l.qty, currency)}
                  </AppText>
                </View>
              </Card>
            ))}

            {/* Pickup or delivery */}
            <View style={{ marginTop: 6 }}>
              <AppText variant="label" style={{ marginBottom: 8 }}>{t('storefront.howToGet')}</AppText>
              <SegmentedSelector
                value={fulfillment}
                onChange={(v) => { setFulfillment(v); setAddressError(undefined); }}
                options={[
                  { value: 'pickup', label: t('storefront.pickup'), icon: 'shopping-bag' },
                  { value: 'delivery', label: t('storefront.delivery'), icon: 'truck' },
                ]}
              />
            </View>

            {fulfillment === 'delivery' ? (
              <DeliveryAddressPicker
                value={deliveryAddr}
                onChange={(a) => { setDeliveryAddr(a); setAddressError(undefined); }}
                error={addressError}
              />
            ) : null}

            {isDelivery && eta > 0 ? (
              <View style={styles.etaRow}>
                <Feather name="clock" size={14} color={theme.colors.textSecondary} />
                <AppText variant="caption" color="secondary">{t('storefront.deliveryEtaLine', { count: eta })}</AppText>
              </View>
            ) : null}

            {/* How they'll pay (settled in person on handover) */}
            <View style={{ marginTop: 6 }}>
              <AppText variant="label" style={{ marginBottom: 8 }}>{t('storefront.payment')}</AppText>
              <SegmentedSelector
                value={payment}
                onChange={setPayment}
                options={[
                  { value: 'cash', label: t('storefront.cash'), icon: 'dollar-sign' },
                  { value: 'card', label: t('storefront.card'), icon: 'credit-card' },
                ]}
              />
              <AppText variant="caption" color="tertiary" style={{ marginTop: 6 }}>
                {fulfillment === 'delivery' ? t('storefront.payOnDelivery') : t('storefront.payOnPickup')}
              </AppText>
            </View>

            <TextAreaField
              label={t('storefront.noteLabel')}
              placeholder={t('storefront.notePlaceholder')}
              value={note}
              onChangeText={setNote}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
            {isDelivery && deliveryFee > 0 ? (
              <>
                <View style={styles.summaryLine}>
                  <AppText variant="bodySm" color="secondary">{t('storefront.subtotal')}</AppText>
                  <AppText variant="bodySm">{formatMoney(total, currency)}</AppText>
                </View>
                <View style={styles.summaryLine}>
                  <AppText variant="bodySm" color="secondary">{t('storefront.deliveryFee')}</AppText>
                  <AppText variant="bodySm">{formatMoney(deliveryFee, currency)}</AppText>
                </View>
              </>
            ) : null}
            <View style={styles.totalRow}>
              <AppText variant="body" color="secondary">{t('storefront.total')}</AppText>
              <AppText variant="h3" style={{ color: theme.colors.primary }}>{formatMoney(grandTotal, currency)}</AppText>
            </View>
            {belowMin ? (
              <AppText variant="caption" color="danger" style={{ marginTop: -4 }}>
                {t('storefront.minOrderNotMet', { amount: formatMoney(minOrder, currency) })}
              </AppText>
            ) : null}
            <PrimaryButton label={t('storefront.placeOrder')} fullWidth loading={placeOrder.isPending} disabled={belowMin} onPress={submit} />
          </View>
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1 },
  back: { width: 22 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  thumb: { width: 44, height: 44, borderRadius: 11 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 6, height: 34 },
  stepBtn: { width: 24, height: 34, alignItems: 'center', justifyContent: 'center' },
  footer: { padding: 20, borderTopWidth: 1, gap: 12 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -4 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
});
