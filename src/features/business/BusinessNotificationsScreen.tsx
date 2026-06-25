import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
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
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useBusinessOrders } from './hooks/useBusinessOrders';
import { isUpcomingStatus } from '@/features/appointments/status';
import { useBusinessConversations } from '@/features/chat/hooks';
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

type TFn = ReturnType<typeof useTranslation>['t'];

function whenLabel(iso: string, t: TFn): string {
  const d = new Date(iso);
  if (isToday(d)) return `${t('common.today')}, ${format(d, 'h:mm a')}`;
  if (isTomorrow(d)) return `${t('common.tomorrow')}, ${format(d, 'h:mm a')}`;
  return format(d, 'EEE, MMM d');
}

export const BusinessNotificationsScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { bookings } = useBusinessBookings();
  const { orders } = useBusinessOrders();
  const { data: conversations } = useBusinessConversations();

  const toneColor: Record<Tone, string> = {
    danger: theme.colors.danger,
    primary: theme.colors.primary,
    secondary: theme.colors.secondary,
  };

  // Live orders (new + in progress) -> tap to the order record.
  const orderItems: NotifItem[] = (orders ?? [])
    .filter((o) => o.status !== 'fulfilled' && o.status !== 'canceled')
    .map((o) => ({
      id: `order-${o.id}`,
      icon: STATUS_ICON[o.status] as keyof typeof Feather.glyphMap,
      tone: o.status === 'pending' ? 'danger' : 'primary',
      title: o.user?.fullName ?? t('business.barNewOrder'),
      subtitle: t(statusLabelKey(o.status, o.fulfillment)),
      meta: o.status === 'pending' ? t('business.notifNew') : whenLabel(o.createdAt, t),
      onPress: () => router.push(`/(business)/order-record/${o.id}` as never),
    }));

  const messageItems: NotifItem[] = (conversations ?? [])
    .filter((c) => c.unreadCount > 0)
    .map((c) => ({
      id: `msg-${c.id}`,
      icon: 'message-circle',
      tone: 'primary',
      title: c.customer.fullName,
      subtitle: c.lastMessage?.body ?? t('business.notifNewMessage'),
      meta: c.unreadCount > 1 ? t('business.notifCountNew_other', { count: c.unreadCount }) : t('business.notifNew'),
      onPress: () => router.push(`/business-chat/${c.id}` as never),
    }));

  const now = Date.now();
  const horizon = now + 14 * 86400_000;
  const upcoming: (NotifItem & { ts: number })[] = bookings
    .filter((b) => {
      const t = new Date(b.startsAt).getTime();
      return isUpcomingStatus(b.status) && t >= now && t <= horizon;
    })
    .map((b): NotifItem & { ts: number } => ({
      id: `apt-${b.id}`,
      icon: 'calendar',
      tone: 'secondary',
      title: t('business.notifPetWithOwner', { pet: b.pet.name, owner: b.pet.owner.fullName }),
      subtitle: b.service?.name ?? t('business.notifAppointment'),
      meta: whenLabel(b.startsAt, t),
      ts: new Date(b.startsAt).getTime(),
      onPress: () => router.push(`/(business)/booking/${b.id}` as never),
    }))
    .sort((a, b) => a.ts - b.ts);

  const isEmpty = !messageItems.length && !upcoming.length && !orderItems.length;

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
        title={t('business.notificationsTitle')}
        onBack={() => goBack(router)}
        style={{ paddingHorizontal: theme.spacing.lg }}
      />
      {isEmpty ? (
        <View style={styles.empty}>
          <EmptyState
            icon={<Feather name="bell" size={28} color={theme.colors.primary} />}
            title={t('business.notifEmptyTitle')}
            description={t('business.notifEmptyDescription')}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {orderItems.length ? (
            <>
              <SectionHeader title={t('business.notifOrdersSection')} />
              {orderItems.map(renderRow)}
            </>
          ) : null}
          {messageItems.length ? (
            <>
              <SectionHeader title={t('business.notifMessagesSection')} />
              {messageItems.map(renderRow)}
            </>
          ) : null}
          {upcoming.length ? (
            <>
              <SectionHeader title={t('business.notifUpcomingSection')} />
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
