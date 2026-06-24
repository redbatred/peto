import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInUp, FadeOutDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { useMyOrders } from '../hooks';
import { STATUS_ICON, stagesFor, statusLabelKey } from '../orderFlow';
import type { Order } from '@/types';

const isActive = (o: Order) => o.status !== 'fulfilled' && o.status !== 'canceled';

/**
 * A persistent "track your order" bar (like big delivery apps) docked above the
 * tab bar whenever the customer has an order in progress. Live status + a thin
 * stage progress bar; tap to open full tracking.
 */
export const ActiveOrderBar: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data: orders = [] } = useMyOrders();

  const order = useMemo(
    () => orders.filter(isActive).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null,
    [orders],
  );

  // Gentle pulse on the live status dot.
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.4, { duration: 900 }), -1, true);
  }, [pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (!order) return null;

  const stages = stagesFor(order.fulfillment);
  const idx = Math.max(0, stages.indexOf(order.status));
  const progress = (idx + 1) / stages.length;

  return (
    <Animated.View entering={FadeInUp.springify().damping(16)} exiting={FadeOutDown.duration(180)} style={styles.docked}>
      <Pressable
        onPress={() => router.push(`/order/${order.id}` as never)}
        style={[styles.bar, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
        accessibilityRole="button"
      >
        <View style={styles.iconWrap}>
          <Feather name={STATUS_ICON[order.status]} size={18} color={theme.colors.primary} />
          <Animated.View style={[styles.liveDot, { backgroundColor: theme.colors.success, borderColor: theme.colors.card }, dot]} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="bodySm" style={{ fontWeight: '700' }} numberOfLines={1}>
            {t(statusLabelKey(order.status, order.fulfillment))}
          </AppText>
          <AppText variant="caption" color="secondary" numberOfLines={1}>
            {order.clinic?.name ?? t('tracking.tapToTrack')}
          </AppText>
          <View style={[styles.track, { backgroundColor: theme.colors.border }]}>
            <View style={[styles.fill, { backgroundColor: theme.colors.primary, width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>
        <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  docked: { alignItems: 'center', paddingHorizontal: 16, paddingTop: 6 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    width: '100%', maxWidth: 460, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16, borderWidth: 1,
    shadowColor: '#0D1B2A', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  iconWrap: { width: 26, alignItems: 'center', justifyContent: 'center' },
  liveDot: { position: 'absolute', top: -2, right: -2, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  track: { height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
});
