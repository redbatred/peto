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
import { isStoreOnly, businessFocus } from '@/features/business/businessMode';
import { BusinessStoreDashboard } from './BusinessStoreDashboard';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { useBusinessOrders } from './hooks/useBusinessOrders';
import { useBusinessListings } from './hooks/useBusinessListings';
import { useBusinessConversations } from '@/features/chat/hooks';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { BusinessStatCard } from './components/BusinessStatCard';
import { Badge } from '@/components/feedback/Badge';
import { STATUS_META, isUpcomingStatus } from '@/features/appointments/status';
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

type TFn = ReturnType<typeof useTranslation>['t'];

function greeting(t: TFn): string {
  const h = new Date().getHours();
  if (h < 12) return `${t('home.greetingMorning')},`;
  if (h < 17) return `${t('home.greetingAfternoon')},`;
  return `${t('home.greetingEvening')},`;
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
  const { listings } = useBusinessListings();
  const { orders } = useBusinessOrders();
  const hasShop = (listings?.length ?? 0) > 0 || (orders?.length ?? 0) > 0;
  const storeMode = isStoreOnly(clinic, hasShop);
  const focus = businessFocus(clinic, hasShop);
  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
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
  const upcomingToday = todayBookings.filter((b) => isUpcomingStatus(b.status)).length;
  const pendingCount  = bookings.filter((b) => b.status === 'pending').length;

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

  // A store doesn't take bookings — show the shop-focused home instead.
  if (storeMode) return <BusinessStoreDashboard />;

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
          onRightPress={() => router.push('/business-notifications' as any)}
        />

        {/* ── Greeting ─────────────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 20, marginBottom: 24 }}>
          <AppText variant="h1">{greeting(t)}</AppText>
          <AppText variant="h1" numberOfLines={2}>{clinic?.name ?? t('business.dashboardYourBusiness')}</AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 4 }}>
            {t('business.dashboardSubtitle')}
          </AppText>
        </View>

        {/* ── New orders banner (a vet/groomer that also sells) ─────────────── */}
        {focus === 'both' && pendingOrders > 0 ? (
          <Pressable
            onPress={() => router.push('/(business)/orders' as any)}
            style={[styles.ordersBanner, { backgroundColor: theme.colors.primary }]}
            accessibilityRole="button"
          >
            <Feather name="shopping-bag" size={20} color="#fff" />
            <View style={{ flex: 1 }}>
              <AppText variant="body" style={{ color: '#fff', fontWeight: '800' }}>
                {t('business.dashboardNewOrders', { count: pendingOrders })}
              </AppText>
              <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.85)' }}>
                {t('business.dashboardNewOrdersHint')}
              </AppText>
            </View>
            <Feather name="arrow-right" size={18} color="#fff" />
          </Pressable>
        ) : null}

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
              <AppText variant="h3" numberOfLines={1} style={{ flexShrink: 1, marginRight: 8 }}>{t('business.dashboardRevenueOverview')}</AppText>
              <AppText variant="bodySm" color="secondary" numberOfLines={1}>{t('business.dashboardThisWeek')} ∨</AppText>
            </View>
            <AppText variant="h1" numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: 4 }}>{formatRevenue(revTotalCents)}</AppText>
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
            {(focus === 'store' ? STORE_QUICK_ACTIONS : focus === 'both' ? BOTH_QUICK_ACTIONS : QUICK_ACTIONS).map((action) => {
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
              <AppText variant="h4" numberOfLines={1} style={{ flex: 1, marginRight: 8 }}>{t('business.dashboardServicePerformance')}</AppText>
              <AppText variant="caption" color="secondary" numberOfLines={1}>{t('business.dashboardThisMonth')} ∨</AppText>
            </View>
            <View style={{ alignItems: 'center', marginVertical: 12 }}>
              <DonutChart slices={donutSlices} totalLabel={formatRevenue(revTotalCents)} />
            </View>
            {groupRevenue.map((g) => (
              <View key={g.label} style={styles.legendRow}>
                <View style={[styles.dot, { backgroundColor: g.color }]} />
                <AppText variant="caption" numberOfLines={1} style={{ flex: 1, marginRight: 8 }}>{g.label}</AppText>
                <AppText variant="caption" color="secondary" numberOfLines={1}>{formatRevenue(g.cents)}</AppText>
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
  const statusMeta = STATUS_META[booking.status];
  const badgeLabel = statusMeta ? t(statusMeta.businessKey) : booking.status;
  const badgeTone  = statusMeta?.tone ?? 'primary';
  const ownerFirst = booking.pet.owner.fullName.split(' ')[0] ?? '';
  const photoUrl   = (booking.pet as any).photoUrl as string | undefined;

  // A thin colour accent groups the row by service kind without extra clutter.
  const grooming = ['grooming-full', 'grooming-bath', 'nail-trim'].includes(booking.service.category);
  const accentColor = grooming
    ? theme.colors.primary
    : booking.service.category === 'vaccination'
      ? theme.colors.success
      : theme.colors.secondary;

  return (
    <Pressable style={styles.scheduleRow} onPress={onPress} accessibilityRole="button">
      {/* Time slot (start over end) */}
      <View style={styles.scheduleTime}>
        <AppText variant="bodySm" style={{ fontWeight: '700' }}>
          {format(new Date(booking.startsAt), 'HH:mm')}
        </AppText>
        <AppText variant="caption" color="secondary">
          {format(new Date(booking.endsAt), 'HH:mm')}
        </AppText>
      </View>

      <View style={[styles.scheduleAccent, { backgroundColor: accentColor }]} />

      {/* Pet avatar */}
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={styles.scheduleAvatar} />
      ) : (
        <View style={[styles.scheduleAvatar, styles.scheduleAvatarFallback, { backgroundColor: theme.colors.primarySoft }]}>
          <AppText variant="bodySm" color="brand" style={{ fontWeight: '700' }}>
            {booking.pet.name.slice(0, 1).toUpperCase()}
          </AppText>
        </View>
      )}

      {/* Pet name + service · owner */}
      <View style={styles.scheduleMain}>
        <AppText variant="bodySm" style={{ fontWeight: '700' }} numberOfLines={1}>
          {booking.pet.name}
        </AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {booking.service.name}{ownerFirst ? ` · ${ownerFirst}` : ''}
        </AppText>
      </View>

      <Badge label={badgeLabel} tone={badgeTone} />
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

// Store businesses don't take bookings, so their quick actions point at the shop.
const STORE_QUICK_ACTIONS: typeof QUICK_ACTIONS = [
  { labelKey: 'business.dashboardActionShop',     icon: 'shopping-bag',   tone: 'primary',   route: '/(business)/listings' },
  { labelKey: 'business.dashboardActionOrders',   icon: 'file-text',      tone: 'secondary', route: '/(business)/orders' },
  { labelKey: 'business.dashboardActionAddClient', icon: 'user-plus',     tone: 'accent',    route: '/(business)/customers' },
  { labelKey: 'business.dashboardActionMessages', icon: 'message-circle', tone: 'primary',   route: '/business-messages' },
];

// A "both" business (vet/groomer + shop) gets Orders as a tab; its quick actions
// surface the shop + the pets/patients screen that no longer has its own tab.
const BOTH_QUICK_ACTIONS: typeof QUICK_ACTIONS = [
  { labelKey: 'business.dashboardActionOrders',   icon: 'file-text',      tone: 'primary',   route: '/(business)/orders' },
  { labelKey: 'business.dashboardActionShop',     icon: 'shopping-bag',   tone: 'secondary', route: '/(business)/listings' },
  { labelKey: 'business.navPets',                 icon: 'heart',          tone: 'accent',    route: '/(business)/pets' },
  { labelKey: 'business.dashboardActionMessages', icon: 'message-circle', tone: 'primary',   route: '/business-messages' },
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
    paddingVertical: 10,
    gap: 10,
  },
  scheduleTime: {
    width: 42,
    alignItems: 'flex-start',
  },
  scheduleAccent: {
    width: 3,
    alignSelf: 'stretch',
    minHeight: 36,
    borderRadius: 2,
  },
  scheduleAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  scheduleAvatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleMain: {
    flex: 1,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
  },
  ordersBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: H_PAD, marginBottom: 16, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16,
    shadowColor: '#0D1B2A', shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5,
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
