import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ReceiptIcon } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { useBusinessOrders } from './hooks/useBusinessOrders';
import { BusinessHeader } from './components/BusinessHeader';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { TopTabs } from '@/components/navigation/TopTabs';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { formatMoney } from '@/utils/money';
import { nextStatus, advanceLabelKey } from '@/features/storefront/orderFlow';
import { openDirections } from '@/lib/openDirections';
import type { Order, OrderStatus } from '@/types';

const H_PAD = 20;

const STATUS_META: Record<OrderStatus, { tone: 'warning' | 'primary' | 'success' | 'danger'; labelKey: string }> = {
  pending:          { tone: 'warning', labelKey: 'business.ordersStatusPending'   },
  confirmed:        { tone: 'primary', labelKey: 'business.ordersStatusConfirmed' },
  preparing:        { tone: 'primary', labelKey: 'tracking.preparing'             },
  ready:            { tone: 'success', labelKey: 'tracking.ready'                 },
  out_for_delivery: { tone: 'primary', labelKey: 'tracking.outForDelivery'        },
  fulfilled:        { tone: 'success', labelKey: 'business.ordersStatusFulfilled' },
  canceled:         { tone: 'danger',  labelKey: 'business.ordersStatusCanceled'  },
};

type OrderTab = 'all' | 'new' | 'active' | 'done';
const TABS: Array<{ key: OrderTab; labelKey: string }> = [
  { key: 'all',    labelKey: 'business.ordersTabAll' },
  { key: 'new',    labelKey: 'business.ordersStatusPending' },
  { key: 'active', labelKey: 'business.ordersTabActive' },
  { key: 'done',   labelKey: 'business.ordersStatusFulfilled' },
];
const ACTIVE_STATUSES: OrderStatus[] = ['confirmed', 'preparing', 'ready', 'out_for_delivery'];

export const BusinessOrdersScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { orders, isLoading, refetch, setStatus, setPaid, isUpdating } = useBusinessOrders();
  const [tab, setTab] = useState<OrderTab>('all');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const filtered = orders.filter((o) =>
    tab === 'all' ? true
      : tab === 'new' ? o.status === 'pending'
        : tab === 'active' ? ACTIVE_STATUSES.includes(o.status)
          : o.status === 'fulfilled');

  if (isLoading) return <LoadingState />;

  return (
    <ScreenContainer padded={false}>
      <BusinessHeader title={t('business.ordersTitle')} />

      <TopTabs
        tabs={TABS.map((tb) => ({ key: tb.key, label: t(tb.labelKey) }))}
        activeKey={tab}
        onTabPress={(k) => setTab(k as OrderTab)}
        style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.md }}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 40, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <ReceiptIcon size={64} color={theme.colors.primary} weight="duotone" />
            <AppText variant="h3" align="center" style={{ marginTop: 16 }}>{t('business.ordersEmptyTitle')}</AppText>
            <AppText variant="body" color="secondary" align="center" style={{ marginTop: 8, maxWidth: 300 }}>
              {t('business.ordersEmptyDescription')}
            </AppText>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filtered.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                onOpen={() => router.push(`/(business)/order-record/${o.id}` as never)}
                onStatus={(status) => setStatus({ id: o.id, status })}
                onPaid={() => setPaid({ id: o.id, paid: true })}
                busy={isUpdating}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const OPEN: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery'];

const OrderCard: React.FC<{ order: Order; onOpen: () => void; onStatus: (s: OrderStatus) => void; onPaid: () => void; busy: boolean }> = ({ order, onOpen, onStatus, onPaid, busy }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const meta = STATUS_META[order.status];
  const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
  const next = nextStatus(order.status, order.fulfillment);
  const advanceKey = advanceLabelKey(order.status, order.fulfillment);
  const isOpen = OPEN.includes(order.status);

  return (
    <Card onPress={onOpen}>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <AppText variant="h4">{order.user?.fullName ?? t('business.ordersGuest')}</AppText>
          <View style={styles.metaRow}>
            <Feather name={order.fulfillment === 'delivery' ? 'truck' : 'shopping-bag'} size={12} color={theme.colors.textSecondary} />
            <AppText variant="caption" color="secondary">
              {t(order.fulfillment === 'delivery' ? 'storefront.delivery' : 'storefront.pickup')} · {t('business.ordersItemCount', { count: itemCount })}
            </AppText>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <AppText variant="h4" style={{ color: theme.colors.primary }}>{formatMoney(order.totalCents, order.currency)}</AppText>
          <Badge label={t(meta.labelKey)} tone={meta.tone} />
        </View>
      </View>

      {order.items.length > 0 ? (
        <View style={[styles.items, { borderTopColor: theme.colors.divider }]}>
          {order.items.map((it, i) => (
            <View key={i} style={styles.itemRow}>
              <AppText variant="bodySm" color="secondary" numberOfLines={1} style={{ flex: 1 }}>{it.qty}× {it.name}</AppText>
              <AppText variant="bodySm" color="secondary">{formatMoney(it.priceCents * it.qty, order.currency)}</AppText>
            </View>
          ))}
        </View>
      ) : null}

      {/* Fulfilment + payment */}
      <View style={[styles.infoRow, { borderTopColor: theme.colors.divider }]}>
        {order.fulfillment === 'delivery' && order.deliveryAddress ? (
          <Pressable
            style={styles.infoLine}
            disabled={order.deliveryLat == null}
            onPress={() => order.deliveryLat != null && openDirections(order.deliveryLat, order.deliveryLng!)}
          >
            <Feather name="map-pin" size={13} color={theme.colors.textSecondary} />
            <AppText variant="caption" color="secondary" numberOfLines={2} style={{ flex: 1 }}>{order.deliveryAddress}</AppText>
            {order.deliveryLat != null ? (
              <View style={styles.dirBtn}>
                <Feather name="navigation" size={12} color={theme.colors.primary} />
                <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>{t('tracking.directions')}</AppText>
              </View>
            ) : null}
          </Pressable>
        ) : null}
        <View style={styles.infoLine}>
          <Feather name={order.paymentMethod === 'card' ? 'credit-card' : 'dollar-sign'} size={13} color={order.paid ? theme.colors.success : theme.colors.textSecondary} />
          <AppText variant="caption" style={{ color: order.paid ? theme.colors.success : theme.colors.textSecondary, fontWeight: order.paid ? '700' : '400' }}>
            {order.paid ? t('tracking.paid') : `${t(order.paymentMethod === 'card' ? 'storefront.card' : 'storefront.cash')} · ${t('storefront.unpaid')}`}
          </AppText>
        </View>
      </View>

      {/* Actions */}
      {advanceKey ? (
        <View style={{ marginTop: 14 }}>
          <PrimaryButton label={t(advanceKey)} size="sm" fullWidth loading={busy} onPress={() => next && onStatus(next)} />
        </View>
      ) : null}
      <View style={styles.actions}>
        {!order.paid && order.status !== 'pending' && order.status !== 'canceled' ? (
          <View style={{ flex: 1 }}>
            <SecondaryButton label={t('tracking.markPaid')} size="sm" fullWidth onPress={onPaid} />
          </View>
        ) : null}
        {isOpen ? (
          <View style={{ flex: 1 }}>
            <SecondaryButton label={t('business.ordersCancel')} size="sm" fullWidth onPress={() => onStatus('canceled')} />
          </View>
        ) : null}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  items: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 6 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  infoRow: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 6 },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dirBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
