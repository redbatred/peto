import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge, type BadgeTone } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { formatMoney } from '@/utils/money';
import { openDirections } from '@/lib/openDirections';
import { useBusinessOrder, useBusinessOrders } from './hooks/useBusinessOrders';
import { stagesFor, statusLabelKey, nextStatus, advanceLabelKey, STATUS_ICON } from '@/features/storefront/orderFlow';
import type { Order, OrderStatus } from '@/types';

const STATUS_TONE: Record<OrderStatus, BadgeTone> = {
  pending: 'warning', confirmed: 'primary', preparing: 'primary', ready: 'success',
  out_for_delivery: 'primary', fulfilled: 'success', canceled: 'danger',
};
const OPEN: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'];

const fmtWhen = (iso: string, locale: string) => {
  try {
    return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  } catch { return iso; }
};

export const BusinessOrderDetailScreen: React.FC = () => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, isLoading } = useBusinessOrder(String(id));
  const { setStatus, setPaid, isUpdating } = useBusinessOrders();

  if (isLoading) return <LoadingState />;
  if (!order) {
    return (
      <ScreenContainer>
        <EmptyState icon={<Feather name="inbox" size={28} color={theme.colors.primary} />} title={t('business.ordersEmptyTitle')} />
      </ScreenContainer>
    );
  }

  const next = nextStatus(order.status, order.fulfillment);
  const advanceKey = advanceLabelKey(order.status, order.fulfillment);
  const isOpen = OPEN.includes(order.status);
  const fee = order.deliveryFeeCents ?? 0;
  const subtotal = order.totalCents - fee;
  const phone = order.user?.phone ?? undefined;

  return (
    <ScreenContainer padded={false}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <Pressable onPress={() => goBack(router)} hitSlop={8} style={{ width: 40 }}>
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <AppText variant="h4">{t('business.orderDetailTitle')}</AppText>
          <AppText variant="caption" color="tertiary">#{String(order.id).slice(-6).toUpperCase()}</AppText>
        </View>
        <Badge label={t(statusLabelKey(order.status, order.fulfillment))} tone={STATUS_TONE[order.status]} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
          {t('business.orderPlaced', { when: fmtWhen(order.createdAt, i18n.language) })}
        </AppText>

        {/* Status timeline */}
        {order.status === 'canceled' ? (
          <Card><View style={styles.row}><Feather name="x-circle" size={18} color={theme.colors.danger} /><AppText variant="body" style={{ fontWeight: '700', color: theme.colors.danger }}>{t('tracking.canceled')}</AppText></View></Card>
        ) : (
          <Card>
            <Timeline status={order.status} fulfillment={order.fulfillment} />
          </Card>
        )}

        {/* Customer */}
        <Card>
          <AppText variant="label" color="secondary" style={styles.cardLabel}>{t('business.orderCustomer')}</AppText>
          <View style={styles.row}>
            <Feather name="user" size={16} color={theme.colors.textSecondary} />
            <AppText variant="body" style={{ flex: 1, fontWeight: '600' }}>{order.user?.fullName ?? '—'}</AppText>
          </View>
          {phone ? (
            <View style={[styles.row, { marginTop: 8 }]}>
              <Feather name="phone" size={16} color={theme.colors.textSecondary} />
              <AppText variant="bodySm" color="secondary" style={{ flex: 1 }}>{phone}</AppText>
              <Pressable onPress={() => Linking.openURL(`tel:${phone}`)} style={[styles.miniBtn, { borderColor: theme.colors.primary }]}>
                <Feather name="phone-call" size={13} color={theme.colors.primary} />
                <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>{t('business.orderCall')}</AppText>
              </Pressable>
            </View>
          ) : null}
          {order.user?.email ? (
            <View style={[styles.row, { marginTop: 8 }]}>
              <Feather name="mail" size={16} color={theme.colors.textSecondary} />
              <AppText variant="bodySm" color="secondary" numberOfLines={1} style={{ flex: 1 }}>{order.user.email}</AppText>
            </View>
          ) : null}
        </Card>

        {/* Fulfillment */}
        <Card>
          <AppText variant="label" color="secondary" style={styles.cardLabel}>{t('business.orderFulfillmentTitle')}</AppText>
          <View style={styles.row}>
            <Feather name={order.fulfillment === 'delivery' ? 'truck' : 'shopping-bag'} size={16} color={theme.colors.textSecondary} />
            <AppText variant="body" style={{ flex: 1, fontWeight: '600' }}>
              {t(order.fulfillment === 'delivery' ? 'storefront.delivery' : 'storefront.pickup')}
            </AppText>
          </View>
          {order.fulfillment === 'delivery' && order.deliveryAddress ? (
            <Pressable
              onPress={() => order.deliveryLat != null && openDirections(order.deliveryLat, order.deliveryLng!)}
              disabled={order.deliveryLat == null}
              style={[styles.row, { marginTop: 8 }]}
            >
              <Feather name="map-pin" size={16} color={theme.colors.textSecondary} />
              <AppText variant="bodySm" color="secondary" style={{ flex: 1 }} numberOfLines={2}>{order.deliveryAddress}</AppText>
              {order.deliveryLat != null ? (
                <View style={[styles.miniBtn, { borderColor: theme.colors.primary }]}>
                  <Feather name="navigation" size={13} color={theme.colors.primary} />
                  <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>{t('tracking.directions')}</AppText>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </Card>

        {/* Items + totals */}
        <Card>
          <AppText variant="label" color="secondary" style={styles.cardLabel}>{t('business.orderItemsTitle')}</AppText>
          {order.items.map((it, i) => (
            <View key={i} style={styles.itemRow}>
              <AppText variant="bodySm" style={{ flex: 1 }} numberOfLines={1}>{it.qty}× {it.name}</AppText>
              <AppText variant="bodySm" color="secondary">{formatMoney(it.priceCents * it.qty, order.currency)}</AppText>
            </View>
          ))}
          <View style={[styles.divider, { backgroundColor: theme.colors.divider }]} />
          {fee > 0 ? (
            <>
              <View style={styles.itemRow}><AppText variant="bodySm" color="secondary" style={{ flex: 1 }}>{t('storefront.subtotal')}</AppText><AppText variant="bodySm" color="secondary">{formatMoney(subtotal, order.currency)}</AppText></View>
              <View style={styles.itemRow}><AppText variant="bodySm" color="secondary" style={{ flex: 1 }}>{t('storefront.deliveryFee')}</AppText><AppText variant="bodySm" color="secondary">{formatMoney(fee, order.currency)}</AppText></View>
            </>
          ) : null}
          <View style={styles.itemRow}>
            <AppText variant="body" style={{ flex: 1, fontWeight: '800' }}>{t('storefront.total')}</AppText>
            <AppText variant="body" style={{ fontWeight: '800', color: theme.colors.primary }}>{formatMoney(order.totalCents, order.currency)}</AppText>
          </View>
        </Card>

        {/* Payment */}
        <Card>
          <AppText variant="label" color="secondary" style={styles.cardLabel}>{t('business.orderPaymentTitle')}</AppText>
          <View style={styles.row}>
            <Feather name={order.paymentMethod === 'card' ? 'credit-card' : 'dollar-sign'} size={16} color={theme.colors.textSecondary} />
            <AppText variant="body" style={{ flex: 1, fontWeight: '600' }}>{t(order.paymentMethod === 'card' ? 'storefront.card' : 'storefront.cash')}</AppText>
            <Badge label={t(order.paid ? 'tracking.paid' : 'business.ordersUnpaid')} tone={order.paid ? 'success' : 'neutral'} />
          </View>
          {!order.paid && order.status !== 'canceled' ? (
            <View style={{ marginTop: 12 }}>
              <SecondaryButton label={t('tracking.markPaid')} size="sm" fullWidth loading={isUpdating} onPress={() => setPaid({ id: order.id, paid: true })} />
            </View>
          ) : null}
        </Card>

        {/* Customer note */}
        {order.note ? (
          <Card>
            <AppText variant="label" color="secondary" style={styles.cardLabel}>{t('business.orderNoteTitle')}</AppText>
            <AppText variant="bodySm" color="secondary">{order.note}</AppText>
          </Card>
        ) : null}
      </ScrollView>

      {/* Sticky actions */}
      {isOpen ? (
        <View style={[styles.footer, { borderTopColor: theme.colors.border }]}>
          {advanceKey && next ? (
            <PrimaryButton label={t(advanceKey)} fullWidth loading={isUpdating} onPress={() => setStatus({ id: order.id, status: next })} />
          ) : null}
          <SecondaryButton label={t('business.ordersCancel')} size="sm" fullWidth onPress={() => setStatus({ id: order.id, status: 'canceled' })} />
        </View>
      ) : null}
    </ScreenContainer>
  );
};

const Timeline: React.FC<{ status: OrderStatus; fulfillment: Order['fulfillment'] }> = ({ status, fulfillment }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const stages = stagesFor(fulfillment);
  const activeIdx = Math.max(0, stages.indexOf(status));
  return (
    <View>
      {stages.map((st, i) => {
        const done = i < activeIdx;
        const current = i === activeIdx;
        const color = done || current ? theme.colors.primary : theme.colors.border;
        return (
          <View key={st} style={styles.tlRow}>
            <View style={styles.tlCol}>
              <View style={[styles.tlDot, { backgroundColor: done || current ? theme.colors.primary : theme.colors.surface, borderColor: color }]}>
                <Feather name={done ? 'check' : STATUS_ICON[st]} size={11} color={done || current ? theme.colors.textOnPrimary : theme.colors.textTertiary} />
              </View>
              {i < stages.length - 1 ? <View style={[styles.tlLine, { backgroundColor: done ? theme.colors.primary : theme.colors.border }]} /> : null}
            </View>
            <AppText variant="bodySm" style={{ fontWeight: current ? '800' : '500', color: current ? theme.colors.textPrimary : theme.colors.textSecondary, paddingTop: 3 }}>
              {t(statusLabelKey(st, fulfillment))}
            </AppText>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderBottomWidth: 1 },
  cardLabel: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  divider: { height: 1, marginVertical: 8 },
  footer: { padding: 16, borderTopWidth: 1, gap: 10 },
  tlRow: { flexDirection: 'row', gap: 12 },
  tlCol: { alignItems: 'center', width: 24 },
  tlDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tlLine: { width: 2, flex: 1, minHeight: 14, marginVertical: 2 },
});
