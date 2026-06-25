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
import { useMyOrders } from '../hooks';
import { stagesFor, statusLabelKey } from '../orderFlow';
import type { Order } from '@/types';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const CARD_W = 460;

const isActive = (o: Order) => o.status !== 'fulfilled' && o.status !== 'canceled';

/**
 * A delightful "order journey" tracker, docked just above the tab bar whenever an
 * order is in progress: a bobbing per-stage emoji, a row of stage dots with a
 * glowing active node, a soft shine sweep, and press feedback. Tap to open
 * full tracking.
 */
export const ActiveOrderBar: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data: orders = [] } = useMyOrders();

  const active = useMemo(
    () => orders.filter(isActive).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [orders],
  );
  const order = active[0] ?? null;
  const multiple = active.length > 1;
  const present = !!order;

  const bob = useSharedValue(0);
  const pulse = useSharedValue(0);
  const shine = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    if (!present) return;
    bob.value = withRepeat(withSequence(withTiming(-3, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(3, { duration: 900, easing: Easing.inOut(Easing.quad) })), -1, true);
    pulse.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false);
    shine.value = withRepeat(withDelay(2400, withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.quad) })), -1, false);
  }, [present, bob, pulse, shine]);

  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));
  const glowStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.value * 1.1 }], opacity: 0.5 * (1 - pulse.value) }));
  const shineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -80 + shine.value * (CARD_W + 160) }, { rotate: '14deg' }], opacity: shine.value > 0.04 && shine.value < 0.96 ? 0.14 : 0 }));
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));

  if (!order) return null;

  const stages = stagesFor(order.fulfillment);
  const activeIdx = Math.max(0, stages.indexOf(order.status));

  return (
    <Animated.View entering={FadeInUp.springify().damping(15)} exiting={FadeOutDown.duration(180)} style={styles.docked}>
      <AnimatedPressable
        onPressIn={() => { press.value = withTiming(0.97, { duration: 110 }); }}
        onPressOut={() => { press.value = withTiming(1, { duration: 150 }); }}
        onPress={() => router.push((multiple ? '/orders' : `/order/${order.id}`) as never)}
        style={[styles.shadow, pressStyle]}
        accessibilityRole="button"
      >
        <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          {/* soft shine sweep */}
          <Animated.View pointerEvents="none" style={[styles.shine, { backgroundColor: theme.colors.primary }, shineStyle]} />

          {/* bobbing brand stage icon (with a count when several orders are live) */}
          <Animated.View style={[styles.iconWrap, bobStyle]}>
            <OrderStageIcon status={order.status} size={28} accentColor={theme.colors.primary} variant={theme.mode} />
            {multiple ? (
              <View style={[styles.countBadge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.card }]}>
                <AppText style={styles.countText}>{active.length}</AppText>
              </View>
            ) : null}
          </Animated.View>

          {multiple ? (
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm" style={{ fontWeight: '800' }} numberOfLines={1}>
                {t('storefront.ordersInProgress', { count: active.length })}
              </AppText>
              <AppText variant="caption" color="secondary" numberOfLines={1}>{t('tracking.tapToTrack')}</AppText>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <AppText variant="bodySm" style={{ fontWeight: '800' }} numberOfLines={1}>
                {t(statusLabelKey(order.status, order.fulfillment))}
              </AppText>
              <AppText variant="caption" color="secondary" numberOfLines={1}>
                {order.clinic?.name ?? t('tracking.tapToTrack')}
              </AppText>

              {/* stage journey dots */}
              <View style={styles.dots}>
                {stages.map((st, i) => {
                  const done = i < activeIdx;
                  const current = i === activeIdx;
                  const color = done || current ? theme.colors.primary : theme.colors.border;
                  return (
                    <React.Fragment key={st}>
                      <View style={[styles.dot, { backgroundColor: color, transform: [{ scale: current ? 1.25 : 1 }] }]}>
                        {current ? (
                          <Animated.View style={[styles.glow, { backgroundColor: theme.colors.primary }, glowStyle]} />
                        ) : null}
                      </View>
                      {i < stages.length - 1 ? (
                        <View style={[styles.segment, { backgroundColor: i < activeIdx ? theme.colors.primary : theme.colors.border }]} />
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          )}

          <Feather name="chevron-right" size={20} color={theme.colors.primary} />
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  docked: { alignItems: 'center', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
  shadow: {
    width: '100%', maxWidth: CARD_W, borderRadius: 20,
    shadowColor: '#0D1B2A', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 14, paddingVertical: 12, borderRadius: 20, borderWidth: 1, overflow: 'hidden',
  },
  shine: { position: 'absolute', top: -20, bottom: -20, width: 46, left: 0 },
  iconWrap: { width: 34, alignItems: 'center', justifyContent: 'center' },
  countBadge: { position: 'absolute', top: -6, right: -4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  dots: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 7, height: 7, borderRadius: 4 },
  segment: { flex: 1, height: 2.5, borderRadius: 2, marginHorizontal: 3, maxWidth: 34 },
});
