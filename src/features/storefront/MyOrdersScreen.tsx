import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useDialog } from '@/components/feedback/DialogProvider';
import { formatMoney } from '@/utils/money';
import { useMyOrders, useCancelOrder } from './hooks';
import type { Order, OrderStatus } from '@/types';

const STATUS_TONE: Record<OrderStatus, 'warning' | 'primary' | 'success' | 'danger'> = {
  pending: 'warning', confirmed: 'primary', preparing: 'primary', ready: 'success',
  out_for_delivery: 'primary', fulfilled: 'success', canceled: 'danger',
};
const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'business.ordersStatusPending', confirmed: 'business.ordersStatusConfirmed',
  preparing: 'tracking.preparing', ready: 'tracking.ready', out_for_delivery: 'tracking.outForDelivery',
  fulfilled: 'business.ordersStatusFulfilled', canceled: 'business.ordersStatusCanceled',
};

export const MyOrdersScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const dialog = useDialog();
  const { data: orders, isLoading, refetch } = useMyOrders();
  const cancelOrder = useCancelOrder();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const onCancel = async (order: Order) => {
    if (await dialog.confirm({
      title: t('storefront.cancelOrderTitle'),
      message: t('storefront.cancelOrderMessage'),
      confirmLabel: t('storefront.cancelOrderConfirm'),
      tone: 'danger',
    })) cancelOrder.mutate(order.id);
  };

  if (isLoading) return <LoadingState />;

  return (
    <ScreenContainer padded={false}>
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <Pressable onPress={() => goBack(router)} hitSlop={8} style={{ width: 22 }}>
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </Pressable>
        <AppText variant="h3">{t('storefront.myOrdersTitle')}</AppText>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 12, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {!orders || orders.length === 0 ? (
          <EmptyState title={t('storefront.myOrdersEmptyTitle')} description={t('storefront.myOrdersEmptyBody')} />
        ) : (
          orders.map((o) => {
            const count = o.items.reduce((s, i) => s + i.qty, 0);
            const canCancel = o.status === 'pending' || o.status === 'confirmed';
            return (
              <Card key={o.id} onPress={() => router.push(`/order/${o.id}` as never)}>
                <View style={styles.top}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="h4" numberOfLines={1}>{o.clinic?.name ?? t('storefront.store')}</AppText>
                    <AppText variant="caption" color="secondary">
                      {format(new Date(o.createdAt), 'd MMM yyyy')} · {t('business.ordersItemCount', { count })}
                    </AppText>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <AppText variant="h4" style={{ color: theme.colors.primary }}>{formatMoney(o.totalCents, o.currency)}</AppText>
                    <Badge label={t(STATUS_LABEL[o.status])} tone={STATUS_TONE[o.status]} />
                  </View>
                </View>

                <View style={[styles.items, { borderTopColor: theme.colors.divider }]}>
                  {o.items.map((it, i) => (
                    <AppText key={i} variant="caption" color="secondary" numberOfLines={1}>
                      {it.qty}× {it.name}
                    </AppText>
                  ))}
                </View>

                {canCancel ? (
                  <View style={{ marginTop: 12 }}>
                    <SecondaryButton label={t('storefront.cancelOrder')} size="sm" onPress={() => onCancel(o)} />
                  </View>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  items: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, gap: 3 },
});
