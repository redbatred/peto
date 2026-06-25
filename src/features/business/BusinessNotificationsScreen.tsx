import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href, type Router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { formatDistanceToNowStrict } from 'date-fns';

import { goBack } from '@/lib/goBack';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { Card } from '@/components/cards/Card';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';
import { useBusinessNotificationsFeed } from '@/features/notifications/hooks';
import type { AppNotification } from '@/types';

const ICON: Record<string, keyof typeof Feather.glyphMap> = {
  order: 'shopping-bag', booking: 'calendar', message: 'message-circle', general: 'bell',
};

/** Route a tapped business notification to its target screen. */
function navTo(router: Router, data?: Record<string, string> | null): void {
  const screen = data?.screen;
  if (!screen) return;
  const { orderId, appointmentId, conversationId, id } = data ?? {};
  if ((screen === 'orders' || screen === 'order') && orderId) router.push(`/(business)/order-record/${orderId}` as Href);
  else if ((screen === 'booking' || screen === 'appointment') && (appointmentId ?? id)) router.push(`/(business)/booking/${appointmentId ?? id}` as Href);
  else if (screen === 'chat' && conversationId) router.push(`/business-chat/${conversationId}` as Href);
}

function timeAgo(iso: string): string {
  try { return formatDistanceToNowStrict(new Date(iso), { addSuffix: false }); } catch { return ''; }
}

export const BusinessNotificationsScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { items, isLoading, markAllRead } = useBusinessNotificationsFeed();

  useEffect(() => {
    const id = setTimeout(() => markAllRead(), 1200);
    return () => clearTimeout(id);
  }, [markAllRead]);

  const renderRow = (n: AppNotification) => (
    <Pressable key={n.id} onPress={() => navTo(router, n.data)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card padded style={[styles.row, !n.readAt && { backgroundColor: theme.colors.primarySoft }]}>
        <View style={styles.iconWrap}>
          <Feather name={ICON[n.type] ?? 'bell'} size={18} color={n.type === 'order' ? theme.colors.primary : theme.colors.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="body" numberOfLines={1} style={{ fontWeight: n.readAt ? '600' : '800' }}>{n.title}</AppText>
          <AppText variant="bodySm" color="secondary" numberOfLines={2}>{n.body}</AppText>
        </View>
        <View style={styles.metaCol}>
          <AppText variant="caption" color="tertiary">{timeAgo(n.createdAt)}</AppText>
          {!n.readAt ? <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} /> : null}
        </View>
      </Card>
    </Pressable>
  );

  return (
    <ScreenContainer padded={false}>
      <Header
        title={t('business.notificationsTitle')}
        onBack={() => goBack(router)}
        style={{ paddingHorizontal: theme.spacing.lg }}
      />
      {isLoading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={<Feather name="bell" size={28} color={theme.colors.primary} />}
            title={t('business.notifEmptyTitle')}
            description={t('business.notifEmptyDescription')}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {items.map(renderRow)}
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  metaCol: { alignItems: 'flex-end', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
});
