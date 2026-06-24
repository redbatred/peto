import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, {
  FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, Easing,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { goBack } from '@/lib/goBack';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useDialog } from '@/components/feedback/DialogProvider';
import { formatMoney } from '@/utils/money';
import { useOrder, useCancelOrder } from './hooks';
import { stagesFor, statusLabelKey, STATUS_ICON } from './orderFlow';
import type { Order, OrderStatus } from '@/types';

export const OrderTrackingScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const dialog = useDialog();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, isLoading } = useOrder(String(id));
  const cancelOrder = useCancelOrder();

  if (isLoading || !order) return <LoadingState />;

  const stages = stagesFor(order.fulfillment);
  const currentIdx = stages.indexOf(order.status);
  const canceled = order.status === 'canceled';
  const canCancel = (['pending', 'confirmed', 'preparing'] as OrderStatus[]).includes(order.status);

  const onCancel = async () => {
    if (await dialog.confirm({
      title: t('storefront.cancelOrderTitle'),
      message: t('storefront.cancelOrderMessage'),
      confirmLabel: t('storefront.cancelOrderConfirm'),
      tone: 'danger',
    })) cancelOrder.mutate(order.id);
  };

  return (
    <ScreenContainer padded={false}>
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <Pressable onPress={() => goBack(router)} hitSlop={8} style={{ width: 22 }}>
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </Pressable>
        <AppText variant="h3">{t('tracking.title')}</AppText>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <Card elevated style={{ backgroundColor: canceled ? theme.colors.dangerSoft : theme.colors.primarySoft }}>
          <AppText variant="label" color="secondary">{order.clinic?.name ?? t('storefront.store')}</AppText>
          <AppText variant="h2" style={{ marginTop: 4, color: canceled ? theme.colors.danger : theme.colors.primary }}>
            {t(canceled ? 'tracking.canceled' : statusLabelKey(order.status, order.fulfillment))}
          </AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 6 }}>
            {canceled ? t('tracking.canceledBody') : t('tracking.estimateNote')}
          </AppText>
        </Card>

        {/* Timeline */}
        {!canceled ? (
          <Card>
            {stages.map((stage, i) => (
              <TimelineRow
                key={stage}
                stage={stage}
                fulfillment={order.fulfillment}
                state={i < currentIdx ? 'done' : i === currentIdx ? 'active' : 'upcoming'}
                isLast={i === stages.length - 1}
                index={i}
              />
            ))}
          </Card>
        ) : null}

        {/* Details */}
        <Card>
          <AppText variant="label" color="secondary" style={{ marginBottom: 10 }}>{t('tracking.orderDetails')}</AppText>
          {order.items.map((it, i) => (
            <View key={i} style={styles.itemRow}>
              <AppText variant="bodySm" color="secondary" numberOfLines={1} style={{ flex: 1 }}>{it.qty}× {it.name}</AppText>
              <AppText variant="bodySm" color="secondary">{formatMoney(it.priceCents * it.qty, order.currency)}</AppText>
            </View>
          ))}
          {order.deliveryFeeCents ? (
            <View style={styles.itemRow}>
              <AppText variant="bodySm" color="secondary" style={{ flex: 1 }}>{t('storefront.deliveryFee')}</AppText>
              <AppText variant="bodySm" color="secondary">{formatMoney(order.deliveryFeeCents, order.currency)}</AppText>
            </View>
          ) : null}
          <View style={[styles.totalRow, { borderTopColor: theme.colors.divider }]}>
            <AppText variant="body" style={{ fontWeight: '700' }}>{t('storefront.total')}</AppText>
            <AppText variant="body" style={{ fontWeight: '700', color: theme.colors.primary }}>{formatMoney(order.totalCents, order.currency)}</AppText>
          </View>

          <Detail
            icon={order.fulfillment === 'delivery' ? 'truck' : 'shopping-bag'}
            label={t(order.fulfillment === 'delivery' ? 'tracking.deliverTo' : 'tracking.pickupAt')}
            value={order.fulfillment === 'delivery' ? (order.deliveryAddress ?? '') : (order.clinic?.name ?? t('storefront.store'))}
          />
          <Detail
            icon={order.paymentMethod === 'card' ? 'credit-card' : 'dollar-sign'}
            label={t('tracking.payment')}
            value={order.paid
              ? t('tracking.paid')
              : `${t(order.paymentMethod === 'card' ? 'storefront.card' : 'storefront.cash')} · ${t(order.fulfillment === 'delivery' ? 'tracking.payOnDelivery' : 'tracking.payOnPickup')}`}
            valueColor={order.paid ? theme.colors.success : undefined}
          />
        </Card>

        {canCancel ? <SecondaryButton label={t('storefront.cancelOrder')} fullWidth onPress={onCancel} /> : null}
      </ScrollView>
    </ScreenContainer>
  );
};

const Detail: React.FC<{ icon: React.ComponentProps<typeof Feather>['name']; label: string; value: string; valueColor?: string }> = ({ icon, label, value, valueColor }) => {
  const theme = useTheme();
  return (
    <View style={[styles.detail, { borderTopColor: theme.colors.divider }]}>
      <Feather name={icon} size={16} color={theme.colors.textSecondary} />
      <View style={{ flex: 1 }}>
        <AppText variant="caption" color="secondary">{label}</AppText>
        <AppText variant="bodySm" style={[{ fontWeight: '600' }, valueColor ? { color: valueColor } : null]} numberOfLines={2}>{value}</AppText>
      </View>
    </View>
  );
};

const TimelineRow: React.FC<{
  stage: OrderStatus; fulfillment: Order['fulfillment']; state: 'done' | 'active' | 'upcoming'; isLast: boolean; index: number;
}> = ({ stage, fulfillment, state, isLast, index }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (state === 'active') {
      pulse.value = withRepeat(withTiming(1.18, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
    }
  }, [state, pulse]);

  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }], opacity: state === 'active' ? 0.25 : 0 }));

  const nodeColor = state === 'upcoming' ? theme.colors.surface : theme.colors.primary;
  const iconColor = state === 'upcoming' ? theme.colors.textTertiary : theme.colors.textOnPrimary;
  const lineColor = state === 'done' ? theme.colors.primary : theme.colors.border;

  return (
    <Animated.View entering={FadeInDown.delay(index * 70).springify().damping(16)} style={styles.row}>
      <View style={styles.nodeCol}>
        <View>
          <Animated.View style={[styles.ring, { backgroundColor: theme.colors.primary }, ring]} />
          <View style={[styles.node, { backgroundColor: nodeColor, borderColor: state === 'upcoming' ? theme.colors.border : theme.colors.primary }]}>
            <Feather name={state === 'done' ? 'check' : STATUS_ICON[stage]} size={15} color={iconColor} />
          </View>
        </View>
        {!isLast ? <View style={[styles.line, { backgroundColor: lineColor }]} /> : null}
      </View>
      <View style={{ flex: 1, paddingTop: 4, paddingBottom: isLast ? 0 : 18 }}>
        <AppText variant="body" style={{ fontWeight: state === 'upcoming' ? '400' : '700', color: state === 'upcoming' ? theme.colors.textSecondary : theme.colors.textPrimary }}>
          {t(statusLabelKey(stage, fulfillment))}
        </AppText>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1 },
  row: { flexDirection: 'row', gap: 14 },
  nodeCol: { alignItems: 'center', width: 32 },
  node: { width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: -3, left: -3, width: 38, height: 38, borderRadius: 19 },
  line: { width: 2, flex: 1, marginVertical: 2, borderRadius: 1 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, marginTop: 10, paddingTop: 10 },
  detail: { flexDirection: 'row', gap: 12, alignItems: 'center', borderTopWidth: 1, marginTop: 14, paddingTop: 14 },
});
