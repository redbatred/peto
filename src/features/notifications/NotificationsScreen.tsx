import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { format, isToday, isTomorrow } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { Card } from '@/components/cards/Card';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useReminders } from '@/store/RemindersContext';
import { useAppointments } from '@/store/AppointmentsContext';
import { isUpcomingStatus } from '@/features/appointments/status';
import { useConversations } from '@/features/chat/hooks';
import { useMyOrders } from '@/features/storefront/hooks';
import { STATUS_ICON, statusLabelKey } from '@/features/storefront/orderFlow';

type Tone = 'danger' | 'primary' | 'secondary';

interface NotifItem {
  id: string;
  icon: keyof typeof Feather.glyphMap;
  tone: Tone;
  title: string;
  subtitle: string;
  meta: string;
  onPress: () => void;
}

function whenLabel(iso: string, t: ReturnType<typeof useTranslation>['t']): string {
  const d = new Date(iso);
  if (isToday(d)) return `${t('common.today')}, ${format(d, 'h:mm a')}`;
  if (isTomorrow(d)) return `${t('common.tomorrow')}, ${format(d, 'h:mm a')}`;
  return format(d, 'EEE, MMM d');
}

export const NotificationsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { pets } = usePets();
  const { reminders } = useReminders();
  const { appointments } = useAppointments();
  const { data: conversations } = useConversations();
  const { data: orders } = useMyOrders();

  const petName = (petId: string) => pets.find((p) => p.id === petId)?.name ?? t('misc.yourPet');
  const toneColor: Record<Tone, string> = {
    danger: theme.colors.danger,
    primary: theme.colors.primary,
    secondary: theme.colors.secondary,
  };
  const messageItems: NotifItem[] = (conversations ?? [])
    .filter((c) => c.unreadCount > 0)
    .map((c) => ({
      id: `msg-${c.id}`,
      icon: 'message-circle',
      tone: 'primary',
      title: c.clinic.name,
      subtitle: c.lastMessage?.body ?? t('misc.newMessage'),
      meta: c.unreadCount > 1 ? t('misc.countNew', { count: c.unreadCount }) : t('misc.new'),
      onPress: () => router.push({ pathname: '/chat/[id]', params: { id: c.id } } as unknown as Href),
    }));

  // Live orders (in progress) — tap through to their tracking screen.
  const orderItems: NotifItem[] = (orders ?? [])
    .filter((o) => o.status !== 'fulfilled' && o.status !== 'canceled')
    .map((o) => ({
      id: `order-${o.id}`,
      icon: STATUS_ICON[o.status] as keyof typeof Feather.glyphMap,
      tone: 'primary',
      title: o.clinic?.name ?? t('storefront.store'),
      subtitle: t(statusLabelKey(o.status, o.fulfillment)),
      meta: whenLabel(o.createdAt, t),
      onPress: () => router.push(`/order/${o.id}` as unknown as Href),
    }));

  const overdueItems: NotifItem[] = reminders
    .filter((r) => r.status === 'overdue')
    .map((r) => ({
      id: `overdue-${r.id}`,
      icon: 'alert-circle',
      tone: 'danger',
      title: r.title,
      subtitle: t('misc.forPet', { name: petName(r.petId) }),
      meta: t('misc.overdue'),
      onPress: () => router.push({ pathname: '/edit-reminder', params: { id: r.id } } as unknown as Href),
    }));

  const now = Date.now();
  const horizon = now + 14 * 86400_000;
  const upcoming: (NotifItem & { ts: number })[] = [];
  appointments
    .filter((a) => {
      const t = new Date(a.startsAt).getTime();
      return isUpcomingStatus(a.status) && t >= now && t <= horizon;
    })
    .forEach((a) =>
      upcoming.push({
        id: `apt-${a.id}`,
        icon: 'calendar',
        tone: 'secondary',
        title: t('misc.upcomingAppointment'),
        subtitle: t('misc.forPet', { name: petName(a.petId) }),
        meta: whenLabel(a.startsAt, t),
        ts: new Date(a.startsAt).getTime(),
        onPress: () => router.push({ pathname: '/appointment/[id]', params: { id: a.id } } as unknown as Href),
      }),
    );
  reminders
    .filter((r) => {
      const t = new Date(r.dueAt).getTime();
      return r.status === 'upcoming' && t >= now && t <= horizon;
    })
    .forEach((r) =>
      upcoming.push({
        id: `up-${r.id}`,
        icon: 'bell',
        tone: 'primary',
        title: r.title,
        subtitle: t('misc.forPet', { name: petName(r.petId) }),
        meta: whenLabel(r.dueAt, t),
        ts: new Date(r.dueAt).getTime(),
        onPress: () => router.push({ pathname: '/edit-reminder', params: { id: r.id } } as unknown as Href),
      }),
    );
  upcoming.sort((a, b) => a.ts - b.ts);

  const isEmpty = !messageItems.length && !overdueItems.length && !upcoming.length && !orderItems.length;

  const renderRow = (item: NotifItem) => (
    <Pressable key={item.id} onPress={item.onPress} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Card padded style={styles.row}>
        <View style={styles.iconWrap}>
          <Feather name={item.icon} size={18} color={toneColor[item.tone]} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText variant="body" numberOfLines={1} style={{ fontWeight: '600' }}>
            {item.title}
          </AppText>
          <AppText variant="bodySm" color="secondary" numberOfLines={1}>
            {item.subtitle}
          </AppText>
        </View>
        <AppText variant="caption" style={{ color: toneColor[item.tone], fontWeight: '600' }}>
          {item.meta}
        </AppText>
      </Card>
    </Pressable>
  );

  return (
    <ScreenContainer padded={false}>
      <Header
        title={t('settings.notifications')}
        onBack={() => goBack(router)}
        style={{ paddingHorizontal: theme.spacing.lg }}
      />
      {isEmpty ? (
        <View style={styles.empty}>
          <EmptyState
            icon={<Feather name="bell" size={28} color={theme.colors.primary} />}
            title={t('misc.notificationsEmptyTitle')}
            description={t('misc.notificationsEmptyDesc')}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {overdueItems.length ? (
            <>
              <SectionHeader title={t('misc.needsAttention')} />
              {overdueItems.map(renderRow)}
            </>
          ) : null}
          {orderItems.length ? (
            <>
              <SectionHeader title={t('misc.orders')} />
              {orderItems.map(renderRow)}
            </>
          ) : null}
          {messageItems.length ? (
            <>
              <SectionHeader title={t('misc.messages')} />
              {messageItems.map(renderRow)}
            </>
          ) : null}
          {upcoming.length ? (
            <>
              <SectionHeader title={t('misc.upcoming')} />
              {upcoming.map(renderRow)}
            </>
          ) : null}
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
});
