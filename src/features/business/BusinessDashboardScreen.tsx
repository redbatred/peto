import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dimensions,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { format, formatDistanceToNow } from 'date-fns';

import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { useBusinessConversations } from '@/features/chat/hooks';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { CardIconBox } from '@/components/cards/CardIconBox';
import { BusinessStatCard } from './components/BusinessStatCard';
import { Badge, type BadgeTone } from '@/components/feedback/Badge';
import { QuickActionCard } from '@/components/cards/QuickActionCard';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PetChatBubble } from '@/components/buttons/PetChatBubble';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { BusinessHeader } from './components/BusinessHeader';
import { resolveToneColors, type QuickActionTone } from '@/utils/toneUtils';
import type { BusinessBooking } from '@/types';
import { WeeklyRevenueChart } from './components/WeeklyRevenueChart';
import { DonutChart, type DonutSlice } from './components/DonutChart';

// ── Constants ─────────────────────────────────────────────────────────────────

const SCREEN_WIDTH = Dimensions.get('window').width;
const H_PAD = 20;

const STATUS_BADGE: Record<string, { labelKey: string; tone: BadgeTone }> = {
  upcoming:     { labelKey: 'business.statusConfirmed',   tone: 'primary' },
  completed:    { labelKey: 'business.statusCompleted',   tone: 'success' },
  canceled:     { labelKey: 'business.statusCancelled',   tone: 'danger'  },
  no_show:      { labelKey: 'business.statusNoShow',      tone: 'warning' },
  check_in_due: { labelKey: 'business.statusCheckInDue',  tone: 'warning' },
};

const SERVICE_ICON: Record<string, React.ComponentProps<typeof Feather>['name']> = {
  consultation:    'activity',
  vaccination:     'shield',
  surgery:         'activity',
  dental:          'smile',
  'grooming-full': 'scissors',
  'grooming-bath': 'scissors',
  'nail-trim':     'scissors',
  other:           'list',
};

type TFn = ReturnType<typeof useTranslation>['t'];

function greeting(t: TFn): string {
  const h = new Date().getHours();
  if (h < 12) return `${t('home.greetingMorning')},`;
  if (h < 17) return `${t('home.greetingAfternoon')},`;
  return `${t('home.greetingEvening')},`;
}

function petAge(birthDate?: string): string {
  if (!birthDate) return '';
  const years = new Date().getFullYear() - new Date(birthDate).getFullYear();
  return years > 0 ? `${years} yrs` : '';
}

function formatRevenue(cents: number): string {
  const val = cents / 100;
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000)     return `$${(val / 1_000).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessDashboardScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { clinic, businessUser } = useBusinessAuthStore();
  const { bookings, isLoading, refetch } = useBusinessBookings();
  const { customers } = useBusinessCustomers();
  const { data: conversations } = useBusinessConversations();
  const unreadMessages = (conversations ?? []).reduce((sum, c) => sum + c.unreadCount, 0);
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const today     = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();

  // ── Revenue helpers ────────────────────────────────────────────────────────
  const revToday = bookings
    .filter((b) => b.status === 'completed' && new Date(b.startsAt).toDateString() === today)
    .reduce((sum, b) => sum + b.service.priceCents, 0);

  const revYesterday = bookings
    .filter((b) => b.status === 'completed' && new Date(b.startsAt).toDateString() === yesterday)
    .reduce((sum, b) => sum + b.service.priceCents, 0);

  const revTodayPct =
    revYesterday === 0
      ? revToday > 0 ? '+100%' : '+0%'
      : `${revToday >= revYesterday ? '+' : ''}${Math.round(((revToday - revYesterday) / revYesterday) * 100)}%`;

  const revTotalCents = bookings
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + b.service.priceCents, 0);

  // ── New clients today ──────────────────────────────────────────────────────
  const newClientsToday = customers.filter(
    (c) => new Date(c.firstBookingAt).toDateString() === today,
  ).length;

  const todayBookings = bookings
    .filter((b) => new Date(b.startsAt).toDateString() === today)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  const todayCount    = todayBookings.length;
  const upcomingToday = todayBookings.filter((b) => b.status === 'upcoming').length;
  const pendingCount  = bookings.filter((b) => b.status === 'upcoming').length;

  // ── Weekly chart data (Mon=0 … Sun=6) ────────────────────────────────────
  const weeklyData: number[] = [0, 0, 0, 0, 0, 0, 0];
  bookings
    .filter((b) => b.status === 'completed')
    .forEach((b) => {
      const jsDay   = new Date(b.startsAt).getDay(); // 0=Sun … 6=Sat
      const chartIdx = jsDay === 0 ? 6 : jsDay - 1;  // remap Mon=0 … Sun=6
      weeklyData[chartIdx] += b.service.priceCents / 100;
    });

  // ── Service performance (donut) ────────────────────────────────────────────
  const SERVICE_GROUPS = [
    { key: 'grooming',     label: t('business.dashboardServiceGrooming'),  color: theme.colors.primary      },
    { key: 'consultation', label: t('business.dashboardServiceWellness'),  color: theme.colors.secondary    },
    { key: 'vaccination',  label: t('business.dashboardServiceVaccines'),  color: theme.colors.accent       },
    { key: 'dental',       label: t('business.dashboardServiceDental'),    color: theme.colors.warning      },
    { key: 'other',        label: t('business.dashboardServiceOther'),     color: theme.colors.textTertiary },
  ];

  const completedBookings = bookings.filter((b) => b.status === 'completed');

  const groupRevenue = SERVICE_GROUPS.map((g) => ({
    ...g,
    cents: completedBookings
      .filter((b) => {
        const cat = b.service.category ?? '';
        if (g.key === 'grooming') return cat === 'grooming-full' || cat === 'grooming-bath' || cat === 'nail-trim';
        return cat === g.key;
      })
      .reduce((s, b) => s + b.service.priceCents, 0),
  }));

  const totalServiceCents = groupRevenue.reduce((s, g) => s + g.cents, 0) || 1;

  const computedSlices: DonutSlice[] = groupRevenue
    .filter((g) => g.cents > 0)
    .map((g) => ({
      label: g.label,
      value: Math.round((g.cents / totalServiceCents) * 100),
      color: g.color,
    }));

  const donutSlices: DonutSlice[] =
    computedSlices.length > 0
      ? computedSlices
      : [
          { label: t('business.dashboardServiceGrooming'),  value: 33, color: theme.colors.primary      },
          { label: t('business.dashboardServiceWellness'),  value: 29, color: theme.colors.secondary    },
          { label: t('business.dashboardServiceVaccines'),  value: 16, color: theme.colors.accent       },
          { label: t('business.dashboardServiceDental'),    value: 13, color: theme.colors.warning      },
          { label: t('business.dashboardServiceOther'),     value:  9, color: theme.colors.textTertiary },
        ];

  const recentActivity = bookings
    .slice()
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())
    .slice(0, 3);

  const initials = (businessUser?.fullName ?? '')
    .split(' ')
    .map((w: string) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const quickTileWidth = (SCREEN_WIDTH - H_PAD * 2 - 12 * 3) / 4;

  return (
    <ScreenContainer padded={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* ── Header ───────────────────────────────────────────────────────── */}
        <BusinessHeader
          paddingHorizontal={H_PAD}
          onMessagesPress={() => router.push('/business-messages' as any)}
          onRightPress={() => router.push('/business-notifications' as any)}
          hasUnread={unreadMessages > 0}
        />

        {/* ── Greeting ─────────────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 20, marginBottom: 24 }}>
          <AppText variant="h1">{greeting(t)}</AppText>
          <AppText variant="h1">{clinic?.name ?? t('business.dashboardYourBusiness')}</AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 4 }}>
            {t('business.dashboardSubtitle')}
          </AppText>
        </View>

        {/* ── Stats horizontal scroll ───────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 12, paddingBottom: 4, alignItems: 'flex-start' }}
        >
          <StatCard
            iconName="calendar"
            iconTone="primary"
            label={t('business.dashboardStatTodayAppointments')}
            value={String(todayCount)}
            sub={t('business.dashboardStatUpcoming', { count: upcomingToday })}
            linkLabel={t('business.dashboardViewSchedule')}
            onPress={() => router.push('/(business)/bookings' as any)}
          />
          <StatCard
            iconName="dollar-sign"
            iconTone="success"
            label={t('business.dashboardStatRevenueToday')}
            value={formatRevenue(revToday)}
            sub={t('business.dashboardStatVsYesterday', { pct: revTodayPct })}
            linkLabel={t('business.dashboardViewBookings')}
            onPress={() => router.push('/(business)/bookings' as any)}
          />
          <StatCard
            iconName="user-plus"
            iconTone="secondary"
            label={t('business.dashboardStatNewClients')}
            value={String(newClientsToday)}
            sub={t('business.dashboardStatVsYesterday', { pct: '+0' })}
            linkLabel={t('business.dashboardViewClients')}
            onPress={() => router.push('/(business)/customers' as any)}
          />
          <StatCard
            iconName="clock"
            iconTone="accent"
            label={t('business.dashboardStatPendingBookings')}
            value={String(pendingCount)}
            sub={t('business.dashboardStatAwaiting')}
            linkLabel={t('business.dashboardReviewNow')}
            onPress={() => router.push('/(business)/bookings' as any)}
          />
        </ScrollView>

        {/* ── Revenue Overview ─────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 24 }}>
          <Card elevated padded>
            <View style={styles.rowBetween}>
              <AppText variant="h3">{t('business.dashboardRevenueOverview')}</AppText>
              <AppText variant="bodySm" color="secondary">{t('business.dashboardThisWeek')} ∨</AppText>
            </View>
            <AppText variant="h1" style={{ marginTop: 4 }}>{formatRevenue(revTotalCents)}</AppText>
            <AppText variant="bodySm" color="success" style={{ marginBottom: 16 }}>
              {t('business.dashboardVsLastWeek', { pct: '+0%' })}
            </AppText>
            <WeeklyRevenueChart data={weeklyData} />
          </Card>
        </View>

        {/* ── Today's Schedule ─────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 28 }}>
          <SectionHeader
            title={t('business.dashboardTodaySchedule')}
            actionLabel={t('common.seeAll')}
            onActionPress={() => router.push('/(business)/bookings' as any)}
          />
          <Card padded>
            {todayBookings.length === 0 ? (
              <AppText
                variant="bodySm"
                color="secondary"
                style={{ textAlign: 'center', paddingVertical: 12 }}
              >
                {t('business.dashboardNoAppointments')}
              </AppText>
            ) : (
              todayBookings.slice(0, 3).map((booking, idx) => (
                <React.Fragment key={booking.id}>
                  {idx > 0 && (
                    <View
                      style={[
                        styles.divider,
                        { backgroundColor: theme.colors.divider },
                      ]}
                    />
                  )}
                  <ScheduleRow
                    booking={booking}
                    onPress={() =>
                      router.push(`/(business)/booking/${booking.id}` as any)
                    }
                  />
                </React.Fragment>
              ))
            )}
            <Pressable
              style={{ marginTop: 16, alignItems: 'center' }}
              onPress={() => router.push('/(business)/bookings' as any)}
            >
              <AppText variant="label" color="brand">{t('business.dashboardViewFullSchedule')}</AppText>
            </Pressable>
          </Card>
        </View>

        {/* ── Quick Actions ─────────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 28 }}>
          <SectionHeader title={t('business.dashboardQuickActions')} />
          <View style={styles.quickRow}>
            {QUICK_ACTIONS.map((action) => {
              const { fg } = resolveToneColors(action.tone, theme);
              return (
                <QuickActionCard
                  key={action.labelKey}
                  label={t(action.labelKey)}
                  tone={action.tone}
                  onPress={
                    action.route
                      ? () => router.push(action.route as any)
                      : () => {}
                  }
                  style={{ width: quickTileWidth }}
                  icon={
                    <Feather name={action.icon} size={22} color={fg} />
                  }
                />
              );
            })}
          </View>
        </View>

        {/* ── Service Performance + Recent Activity ─────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 28 }}>
          {/* Service Performance */}
          <Card padded>
            <View style={styles.rowBetween}>
              <AppText variant="h4" style={{ flex: 1 }}>{t('business.dashboardServicePerformance')}</AppText>
              <AppText variant="caption" color="secondary">{t('business.dashboardThisMonth')} ∨</AppText>
            </View>
            <View style={{ alignItems: 'center', marginVertical: 12 }}>
              <DonutChart slices={donutSlices} totalLabel={formatRevenue(revTotalCents)} />
            </View>
            {groupRevenue.map((g) => (
              <View key={g.label} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: g.color }]} />
                <AppText variant="caption" style={{ flex: 1 }}>{g.label}</AppText>
                <AppText variant="caption" color="secondary">{formatRevenue(g.cents)}</AppText>
              </View>
            ))}
          </Card>

          {/* Recent Activity */}
          <Card padded style={{ marginTop: 12 }}>
            <AppText variant="h4" style={{ marginBottom: 12 }}>{t('business.dashboardRecentActivity')}</AppText>
            {recentActivity.length === 0 ? (
              <AppText variant="caption" color="secondary">{t('business.dashboardNoRecentActivity')}</AppText>
            ) : (
              recentActivity.map((b) => <ActivityRow key={b.id} booking={b} />)
            )}
            <Pressable style={{ marginTop: 12 }} onPress={() => router.push('/(business)/bookings' as any)}>
              <AppText variant="caption" color="brand">{t('business.dashboardViewAllBookings')}</AppText>
            </Pressable>
          </Card>
        </View>
      </ScrollView>

      {/* Shared floating chat bubble (same as the consumer side) */}
      <PetChatBubble
        unreadCount={unreadMessages}
        onPress={() => router.push('/business-messages' as any)}
      />
    </ScreenContainer>
  );
};

// ── StatCard ──────────────────────────────────────────────────────────────────

type StatCardTone = 'primary' | 'success' | 'secondary' | 'accent';

const TONE_COLOR = (theme: ReturnType<typeof useTheme>): Record<StatCardTone, string> => ({
  primary:   theme.colors.primary,
  success:   theme.colors.success,
  secondary: theme.colors.secondary,
  accent:    theme.colors.accent,
});

function StatCard({
  iconName,
  iconTone,
  label,
  value,
  sub,
  linkLabel,
  onPress,
}: {
  iconName: React.ComponentProps<typeof Feather>['name'];
  iconTone: StatCardTone;
  label: string;
  value: string;
  sub: string;
  linkLabel: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const fg = TONE_COLOR(theme)[iconTone];

  return (
    <BusinessStatCard
      icon={iconName}
      color={fg}
      value={value}
      label={label}
      sub={sub}
      linkLabel={linkLabel}
      onPress={onPress}
      width={160}
    />
  );
}

// ── ScheduleRow ───────────────────────────────────────────────────────────────

function ScheduleRow({
  booking,
  onPress,
}: {
  booking: BusinessBooking;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const badge = STATUS_BADGE[booking.status] ?? {
    labelKey: '',
    tone: 'primary' as BadgeTone,
  };
  const badgeLabel = badge.labelKey ? t(badge.labelKey) : booking.status;
  const serviceIconName = SERVICE_ICON[booking.service.category] ?? 'list';
  const age = petAge((booking.pet as any).birthDate);

  const grooming = ['grooming-full', 'grooming-bath', 'nail-trim'].includes(
    booking.service.category,
  );
  const cardTone = grooming ? 'primary' : booking.service.category === 'vaccination' ? 'success' : 'secondary';

  return (
    <Pressable style={styles.scheduleRow} onPress={onPress}>
      <View style={{ width: 48 }}>
        <AppText variant="label" style={{ fontSize: 12 }}>
          {format(new Date(booking.startsAt), 'hh:mm')}
        </AppText>
        <AppText variant="caption" color="secondary">
          {format(new Date(booking.startsAt), 'a')}
        </AppText>
      </View>

      {(booking.pet as any).photoUrl ? (
        <Image
          source={{ uri: (booking.pet as any).photoUrl }}
          style={styles.petAvatar}
        />
      ) : (
        <View
          style={[
            styles.petAvatar,
            {
              backgroundColor: theme.colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
          <AppText variant="caption" color="brand" style={{ fontWeight: '700' }}>
            {booking.pet.name.slice(0, 1)}
          </AppText>
        </View>
      )}

      <View style={{ flex: 1, marginLeft: 8 }}>
        <AppText variant="h4" style={{ fontSize: 13 }}>{booking.pet.name}</AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {booking.pet.breed ?? booking.pet.species}
          {age ? ` · ${age}` : ''}
        </AppText>
      </View>

      <View
        style={{
          width: 110,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <CardIconBox
          tone={cardTone}
          icon={
            <Feather name={serviceIconName} size={14} color={theme.colors.textPrimary} />
          }
          style={{ width: 32, height: 32 }}
        />
        <View style={{ flex: 1 }}>
          <AppText variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>
            {booking.service.name}
          </AppText>
          <AppText variant="caption" color="secondary" numberOfLines={1}>
            {booking.pet.owner.fullName}
          </AppText>
        </View>
      </View>

      <Badge label={badgeLabel} tone={badge.tone} />
    </Pressable>
  );
}

// ── ActivityRow ───────────────────────────────────────────────────────────────

function ActivityRow({ booking }: { booking: BusinessBooking }) {
  const { t } = useTranslation();
  const theme = useTheme();

  const icon: React.ComponentProps<typeof Feather>['name'] =
    booking.status === 'completed' ? 'check' :
    booking.status === 'canceled'  ? 'x'     : 'calendar';

  const fg =
    booking.status === 'completed' ? theme.colors.success :
    booking.status === 'canceled'  ? theme.colors.danger  : theme.colors.primary;

  const title =
    booking.status === 'completed' ? t('business.dashboardActivityCompleted') :
    booking.status === 'canceled'  ? t('business.dashboardActivityCancelled') : t('business.dashboardActivityCreated');

  const sub = `${booking.pet.name} · ${booking.service.name}`;

  let timeAgo = '';
  try {
    timeAgo = formatDistanceToNow(new Date(booking.startsAt), { addSuffix: true });
  } catch { /* noop */ }

  return (
    <View style={styles.activityRow}>
      <View style={styles.activityIcon}>
        <Feather name={icon} size={14} color={fg} />
      </View>
      <View style={{ flex: 1, marginLeft: 8 }}>
        <AppText variant="caption" style={{ fontWeight: '600' }} numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>{sub}</AppText>
      </View>
      <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
        {timeAgo}
      </AppText>
    </View>
  );
}

// ── Quick actions data ─────────────────────────────────────────────────────────

const QUICK_ACTIONS: Array<{
  labelKey: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  tone: QuickActionTone;
  route?: string;
}> = [
  { labelKey: 'business.dashboardActionBookings',  icon: 'calendar',       tone: 'primary',   route: '/(business)/bookings' },
  { labelKey: 'business.dashboardActionAddClient', icon: 'user-plus',      tone: 'secondary', route: '/(business)/customers' },
  { labelKey: 'business.dashboardActionMessages',  icon: 'message-circle', tone: 'accent',    route: '/business-messages' },
  { labelKey: 'business.dashboardActionServices',  icon: 'grid',           tone: 'primary',   route: '/(business)/services' },
];

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  petAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
