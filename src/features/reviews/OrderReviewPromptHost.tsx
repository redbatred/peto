import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FontAwesome5 } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';

import { useTheme } from '@/theme';
import { api } from '@/lib/apiClient';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useAuthStore } from '@/store/authStore';
import { useOrderReviewPromptStore } from '@/store/orderReviewPromptStore';
import { useMyOrders } from '@/features/storefront/hooks';
import type { Order } from '@/types';

const RECENT_MS = 14 * 24 * 60 * 60 * 1000; // don't nudge for very old orders
const REMINDER_DELAY_S = 15 * 60;

/**
 * After an order is delivered/picked up, slides up a sheet to rate what they got
 * (one star row per product). Posts a product review for each rated item.
 */
export const OrderReviewPromptHost: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const isGuest = useAuthStore((s) => s.isGuest);
  const { data: orders = [] } = useMyOrders();
  const prompted = useOrderReviewPromptStore((s) => s.prompted);
  const markPrompted = useOrderReviewPromptStore((s) => s.markPrompted);

  const [active, setActive] = useState<Order | null>(null);
  const [ratings, setRatings] = useState<Record<string, number>>({});

  // Distinct products in the active order (orders can repeat a listing).
  const items = useMemo(() => {
    if (!active) return [];
    const seen = new Set<string>();
    return active.items.filter((it) => (seen.has(it.listingId) ? false : (seen.add(it.listingId), true)));
  }, [active]);

  const candidate = useMemo(() => {
    if (isGuest) return null;
    const now = Date.now();
    return orders
      .filter((o) => o.status === 'fulfilled' && !prompted[o.id] && now - Date.parse(o.createdAt) < RECENT_MS)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null;
  }, [orders, prompted, isGuest]);

  useEffect(() => {
    if (candidate && !active) { setActive(candidate); setRatings({}); }
  }, [candidate, active]);

  const submit = useMutation({
    mutationFn: async (entries: { listingId: string; rating: number }[]) => {
      await Promise.all(entries.map((e) => api.post(`/listings/${e.listingId}/reviews`, { rating: e.rating })));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['marketplace-listings'] });
      items.forEach((it) => qc.invalidateQueries({ queryKey: ['product-reviews', it.listingId] }));
    },
  });

  if (!active) return null;

  const storeName = active.clinic?.name ?? t('storefront.store');
  const rated = items.filter((it) => (ratings[it.listingId] ?? 0) >= 1).map((it) => ({ listingId: it.listingId, rating: ratings[it.listingId] }));

  const close = () => { markPrompted(active.id); setActive(null); };
  const handleSubmit = () => {
    if (!rated.length) return;
    submit.mutate(rated, { onSuccess: close });
  };
  const handleLater = async () => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: t('storefront.rateOrderReminderTitle'),
          body: t('storefront.rateOrderReminderBody', { store: storeName }),
          data: { screen: 'order', orderId: active.id },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: REMINDER_DELAY_S, channelId: 'peto-default' },
      });
    } catch { /* best-effort */ }
    close();
  };

  return (
    <BottomSheet onClose={close}>
      <View style={styles.content}>
        <AppText variant="h3" align="center">{t('storefront.rateOrderTitle')}</AppText>
        <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 2 }}>
          {t('storefront.rateOrderBody', { store: storeName })}
        </AppText>

        <View style={{ gap: 12, marginTop: 4 }}>
          {items.map((it) => {
            const value = ratings[it.listingId] ?? 0;
            return (
              <View key={it.listingId} style={styles.itemRow}>
                <AppText variant="bodySm" numberOfLines={1} style={{ flex: 1, fontWeight: '600' }}>{it.name}</AppText>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Pressable key={s} onPress={() => setRatings((r) => ({ ...r, [it.listingId]: s }))} hitSlop={4}>
                      <FontAwesome5 name="star" solid size={22} color={s <= value ? theme.colors.warning : theme.colors.border} />
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })}
        </View>

        <PrimaryButton label={t('storefront.submitReview')} fullWidth loading={submit.isPending} disabled={!rated.length} onPress={handleSubmit} />
        <Pressable onPress={handleLater} style={styles.later} accessibilityRole="button">
          <AppText variant="body" color="secondary">{t('reviews.later', 'Maybe later')}</AppText>
        </Pressable>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8, gap: 14 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stars: { flexDirection: 'row', gap: 6 },
  later: { alignItems: 'center', paddingVertical: 8 },
});
