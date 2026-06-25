import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, {
  FadeInUp, FadeOutDown, useAnimatedStyle, useSharedValue,
  withDelay, withRepeat, withSequence, withTiming, Easing,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { OrderStageIcon } from '@/components/icons';
import { formatMoney } from '@/utils/money';
import { useBusinessOrders } from '../hooks/useBusinessOrders';
import { nextStatus, advanceLabelKey, statusLabelKey } from '@/features/storefront/orderFlow';
import type { Order } from '@/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const isActive = (o: Order) => o.status !== 'fulfilled' && o.status !== 'canceled';
// New first, then oldest-active first (FIFO, the next one to work on).
const urgency = (o: Order) => (o.status === 'pending' ? 0 : 1);

/**
 * Persistent merchant order bar, docked above the business tab bar whenever there
 * are live orders. Appears the instant an order arrives. One active order shows
 * its status + an Accept/advance action inline; several show a count. Tap to open
 * the Orders screen.
 */
export const BusinessActiveOrdersBar: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { orders, setStatus, isUpdating } = useBusinessOrders();

  const active = useMemo(
    () => orders.filter(isActive).sort((a, b) => urgency(a) - urgency(b) || Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [orders],
  );
  const pendingCount = active.filter((o) => o.status === 'pending').length;
  const present = active.length > 0;
  const urgent = pendingCount > 0;

  const bob = useSharedValue(0);
  const pulse = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    if (!present) return;
    bob.value = withRepeat(withSequence(withTiming(-3, { duration: 850, easing: Easing.inOut(Easing.quad) }), withTiming(3, { duration: 850, easing: Easing.inOut(Easing.quad) })), -1, true);
    // A snappier pulse while a NEW order is waiting to be accepted.
    pulse.value = urgent
      ? withRepeat(withSequence(withTiming(1, { duration: 600 }), withDelay(120, withTiming(0, { duration: 600 }))), -1, false)
      : withTiming(0);
  }, [present, urgent, bob, pulse]);

  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 1.4 }], opacity: 0.45 * (1 - pulse.value) }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  if (!present) return null;

  const goToOrders = () => router.push('/(business)/orders' as never);
  const onPressIn = () => { press.value = withTiming(0.97, { duration: 110 }); };
  const onPressOut = () => { press.value = withTiming(1, { duration: 150 }); };

  const single = active.length === 1 ? active[0] : null;
  const openTarget = single ? () => router.push(`/(business)/order-record/${single.id}` as never) : goToOrders;
  const accentBg = urgent ? theme.colors.primary : theme.colors.card;
  const onAccent = urgent ? '#fff' : theme.colors.textPrimary;
  const subColor = urgent ? 'rgba(255,255,255,0.85)' : theme.colors.textSecondary;

  return (
    <Animated.View entering={FadeInUp.springify().damping(15)} exiting={FadeOutDown.duration(180)} style={styles.docked}>
      <AnimatedPressable onPressIn={onPressIn} onPressOut={onPressOut} onPress={openTarget} style={[styles.shadow, pressStyle]} accessibilityRole="button">
        <View style={[styles.card, { backgroundColor: accentBg, borderColor: urgent ? 'transparent' : theme.colors.border }]}>
          <View style={styles.iconWrap}>
            <Animated.View style={bobStyle}>
              <OrderStageIcon
                status={single ? single.status : 'ready'}
                newOrder={urgent}
                size={26}
                color={urgent ? onAccent : undefined}
                accentColor={urgent ? onAccent : theme.colors.primary}
                variant={theme.mode}
              />
            </Animated.View>
            {urgent ? <Animated.View pointerEvents="none" style={[styles.glow, { backgroundColor: onAccent }, glowStyle]} /> : null}
          </View>

          {single ? (
            <SingleContent order={single} onAccent={onAccent} subColor={subColor} />
          ) : (
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm" style={{ fontWeight: '800', color: onAccent }} numberOfLines={1}>
                {t('business.barActiveOrders', { count: active.length })}
              </AppText>
              <AppText variant="caption" style={{ color: subColor }} numberOfLines={1}>
                {pendingCount > 0 ? `${t('business.barNew', { count: pendingCount })} · ${t('business.barTapManage')}` : t('business.barTapManage')}
              </AppText>
            </View>
          )}

          {/* Inline action for a single order: Accept (pending) or advance a stage. */}
          {single ? (
            <SingleAction order={single} urgent={urgent} busy={isUpdating}
              onAccept={() => setStatus({ id: single.id, status: 'confirmed' })}
              onAdvance={() => { const n = nextStatus(single.status, single.fulfillment); if (n) setStatus({ id: single.id, status: n }); }}
            />
          ) : (
            <Feather name="chevron-right" size={20} color={onAccent} />
          )}
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
};

const SingleContent: React.FC<{ order: Order; onAccent: string; subColor: string }> = ({ order, onAccent, subColor }) => {
  const { t } = useTranslation();
  const count = order.items.reduce((s, it) => s + it.qty, 0);
  const title = order.status === 'pending' ? t('business.barNewOrder') : t(statusLabelKey(order.status, order.fulfillment));
  return (
    <View style={{ flex: 1 }}>
      <AppText variant="bodySm" style={{ fontWeight: '800', color: onAccent }} numberOfLines={1}>{title}</AppText>
      <AppText variant="caption" style={{ color: subColor }} numberOfLines={1}>
        {t('business.barItems', { count })} · {formatMoney(order.totalCents, order.currency)}
      </AppText>
    </View>
  );
};

const SingleAction: React.FC<{
  order: Order; urgent: boolean; busy: boolean;
  onAccept: () => void; onAdvance: () => void;
}> = ({ order, urgent, busy, onAccept, onAdvance }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  if (order.status === 'pending') {
    return (
      <Pressable onPress={onAccept} disabled={busy} hitSlop={6} style={[styles.actionBtn, { backgroundColor: urgent ? '#fff' : theme.colors.primary }]}>
        <AppText variant="caption" style={{ fontWeight: '800', color: urgent ? theme.colors.primary : '#fff' }}>{t('business.barAccept')}</AppText>
      </Pressable>
    );
  }
  const key = advanceLabelKey(order.status, order.fulfillment);
  if (!key) return <Feather name="chevron-right" size={20} color={theme.colors.textTertiary} />;
  return (
    <Pressable onPress={onAdvance} disabled={busy} hitSlop={6} style={[styles.actionBtn, { backgroundColor: theme.colors.primary }]}>
      <AppText variant="caption" style={{ fontWeight: '800', color: '#fff' }} numberOfLines={1}>{t(key)}</AppText>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  docked: { alignItems: 'center', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
  shadow: {
    width: '100%', maxWidth: 460, borderRadius: 20,
    shadowColor: '#0D1B2A', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  iconWrap: { width: 34, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 30, height: 30, borderRadius: 15 },
  actionBtn: { paddingHorizontal: 14, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', maxWidth: 150 },
});
