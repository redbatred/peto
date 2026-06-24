import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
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
import type { Order, OrderStatus } from '@/types';

const H_PAD = 20;

const STATUS_META: Record<OrderStatus, { tone: 'warning' | 'primary' | 'success' | 'danger'; labelKey: string }> = {
  pending:   { tone: 'warning', labelKey: 'business.ordersStatusPending'   },
  confirmed: { tone: 'primary', labelKey: 'business.ordersStatusConfirmed' },
  fulfilled: { tone: 'success', labelKey: 'business.ordersStatusFulfilled' },
  canceled:  { tone: 'danger',  labelKey: 'business.ordersStatusCanceled'  },
};

const TABS: Array<{ key: OrderStatus | 'all'; labelKey: string }> = [
  { key: 'all',       labelKey: 'business.ordersTabAll' },
  { key: 'pending',   labelKey: 'business.ordersStatusPending' },
  { key: 'confirmed', labelKey: 'business.ordersStatusConfirmed' },
  { key: 'fulfilled', labelKey: 'business.ordersStatusFulfilled' },
];

export const BusinessOrdersScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { orders, isLoading, refetch, setStatus, isUpdating } = useBusinessOrders();
  const [tab, setTab] = useState<OrderStatus | 'all'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const filtered = orders.filter((o) => tab === 'all' || o.status === tab);

  if (isLoading) return <LoadingState />;

  return (
    <ScreenContainer padded={false}>
      <BusinessHeader title={t('business.ordersTitle')} />

      <TopTabs
        tabs={TABS.map((tb) => ({ key: tb.key, label: t(tb.labelKey) }))}
        activeKey={tab}
        onTabPress={(k) => setTab(k as OrderStatus | 'all')}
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
              <OrderCard key={o.id} order={o} onStatus={(status) => setStatus({ id: o.id, status })} busy={isUpdating} />
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const OrderCard: React.FC<{ order: Order; onStatus: (s: OrderStatus) => void; busy: boolean }> = ({ order, onStatus, busy }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const meta = STATUS_META[order.status];
  const itemCount = order.items.reduce((s, i) => s + i.qty, 0);

  return (
    <Card>
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <AppText variant="h4">{order.user?.fullName ?? t('business.ordersGuest')}</AppText>
          <AppText variant="caption" color="secondary">
            {t('business.ordersItemCount', { count: itemCount })}
          </AppText>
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

      {order.status === 'pending' || order.status === 'confirmed' ? (
        <View style={styles.actions}>
          {order.status === 'pending' ? (
            <View style={{ flex: 1 }}>
              <PrimaryButton label={t('business.ordersConfirm')} size="sm" fullWidth loading={busy} onPress={() => onStatus('confirmed')} />
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <PrimaryButton label={t('business.ordersFulfill')} size="sm" fullWidth loading={busy} onPress={() => onStatus('fulfilled')} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <SecondaryButton label={t('business.ordersCancel')} size="sm" fullWidth onPress={() => onStatus('canceled')} />
          </View>
        </View>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  items: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, gap: 6 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
