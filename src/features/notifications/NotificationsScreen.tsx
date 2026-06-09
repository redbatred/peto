import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { format, isToday, isTomorrow } from 'date-fns';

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
import { useConversations } from '@/features/chat/hooks';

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

function whenLabel(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return `Today, ${format(d, 'h:mm a')}`;
  if (isTomorrow(d)) return `Tomorrow, ${format(d, 'h:mm a')}`;
  return format(d, 'EEE, MMM d');
}

export const NotificationsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { pets } = usePets();
  const { reminders } = useReminders();
  const { appointments } = useAppointments();
  const { data: conversations } = useConversations();

  const petName = (petId: string) => pets.find((p) => p.id === petId)?.name ?? 'your pet';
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
      subtitle: c.lastMessage?.body ?? 'New message',
      meta: c.unreadCount > 1 ? `${c.unreadCount} new` : 'New',
      onPress: () => router.push({ pathname: '/chat/[id]', params: { id: c.id } } as unknown as Href),
    }));

  const overdueItems: NotifItem[] = reminders
    .filter((r) => r.status === 'overdue')
    .map((r) => ({
      id: `overdue-${r.id}`,
      icon: 'alert-circle',
      tone: 'danger',
      title: r.title,
      subtitle: `For ${petName(r.petId)}`,
      meta: 'Overdue',
      onPress: () => router.push({ pathname: '/edit-reminder', params: { id: r.id } } as unknown as Href),
    }));

  const now = Date.now();
  const horizon = now + 14 * 86400_000;
  const upcoming: (NotifItem & { ts: number })[] = [];
  appointments
    .filter((a) => {
      const t = new Date(a.startsAt).getTime();
      return a.status === 'upcoming' && t >= now && t <= horizon;
    })
    .forEach((a) =>
      upcoming.push({
        id: `apt-${a.id}`,
        icon: 'calendar',
        tone: 'secondary',
        title: 'Upcoming appointment',
        subtitle: `For ${petName(a.petId)}`,
        meta: whenLabel(a.startsAt),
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
        subtitle: `For ${petName(r.petId)}`,
        meta: whenLabel(r.dueAt),
        ts: new Date(r.dueAt).getTime(),
        onPress: () => router.push({ pathname: '/edit-reminder', params: { id: r.id } } as unknown as Href),
      }),
    );
  upcoming.sort((a, b) => a.ts - b.ts);

  const isEmpty = !messageItems.length && !overdueItems.length && !upcoming.length;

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
        title="Notifications"
        onBack={() => goBack(router)}
        style={{ paddingHorizontal: theme.spacing.lg }}
      />
      {isEmpty ? (
        <View style={styles.empty}>
          <EmptyState
            icon={<Feather name="bell" size={28} color={theme.colors.primary} />}
            title="You're all caught up"
            description="Alerts about your pets, appointments, and messages will show up here."
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {overdueItems.length ? (
            <>
              <SectionHeader title="Needs attention" />
              {overdueItems.map(renderRow)}
            </>
          ) : null}
          {messageItems.length ? (
            <>
              <SectionHeader title="Messages" />
              {messageItems.map(renderRow)}
            </>
          ) : null}
          {upcoming.length ? (
            <>
              <SectionHeader title="Upcoming" />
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
