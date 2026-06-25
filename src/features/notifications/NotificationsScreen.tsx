import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href, type Router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { formatDistanceToNowStrict } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { Card } from '@/components/cards/Card';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';
import { useNotifications } from './hooks';
import type { AppNotification } from '@/types';

const ICON: Record<string, keyof typeof Feather.glyphMap> = {
  order: 'shopping-bag', booking: 'calendar', reminder: 'clock', message: 'message-circle', general: 'bell',
};

/** Route a tapped notification to its target screen (mirrors the push-tap routing). */
function navTo(router: Router, data?: Record<string, string> | null): void {
  const screen = data?.screen;
  if (!screen) return;
  const { orderId, appointmentId, conversationId, clinicId, id } = data ?? {};
  if (screen === 'order' && orderId) router.push(`/order/${orderId}` as Href);
  else if ((screen === 'appointment' || screen === 'booking') && (appointmentId ?? id)) router.push(`/appointment/${appointmentId ?? id}` as Href);
  else if (screen === 'chat' && conversationId) router.push({ pathname: '/chat/[id]', params: { id: conversationId } } as unknown as Href);
  else if (screen === 'clinic' && clinicId) router.push(`/clinic/${clinicId}` as Href);
  else if (screen === 'edit-reminder' && id) router.push(`/edit-reminder?id=${id}` as Href);
}

function timeAgo(iso: string): string {
  try { return formatDistanceToNowStrict(new Date(iso), { addSuffix: false }); } catch { return ''; }
}

export const NotificationsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { items, isLoading, markAllRead } = useNotifications();

  // Clear the unread badge shortly after the user has seen the list.
  useEffect(() => {
    const id = setTimeout(() => markAllRead(), 1200);
    return () => clearTimeout(id);
  }, [markAllRead]);

  const renderRow = (n: AppNotification) => (
    <Pressable key={n.id} onPress={() => navTo(router, n.data)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card padded style={[styles.row, !n.readAt && { backgroundColor: theme.colors.primarySoft }]}>
        <View style={styles.iconWrap}>
          <Feather name={ICON[n.type] ?? 'bell'} size={18} color={theme.colors.primary} />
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
      <Header title={t('settings.notifications')} onBack={() => goBack(router)} style={{ paddingHorizontal: theme.spacing.lg }} />
      {isLoading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            icon={<Feather name="bell" size={28} color={theme.colors.primary} />}
            title={t('misc.notificationsEmptyTitle')}
            description={t('misc.notificationsEmptyDesc')}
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
