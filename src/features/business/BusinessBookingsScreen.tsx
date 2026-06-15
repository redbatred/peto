import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  format,
  addDays,
  startOfWeek,
  isSameDay,
} from 'date-fns';

import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TopTabs } from '@/components/navigation/TopTabs';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FloatingActionButton } from '@/components/buttons/FloatingActionButton';
import { BusinessHeader } from './components/BusinessHeader';
import { STATUS_META } from '@/features/appointments/status';
import type { AppointmentStatus, BusinessBooking } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

const H_PAD = 20;

const TABS = [
  { key: 'all',              labelKey: 'business.bookingsTabAll'         },
  { key: 'pending',          labelKey: 'business.bookingsTabPending'     },
  { key: 'upcoming',         labelKey: 'business.bookingsTabUpcoming'    },
  { key: 'awaiting_outcome', labelKey: 'business.bookingsTabNeedsReview' },
  { key: 'completed',        labelKey: 'business.bookingsTabCompleted'   },
  { key: 'canceled',         labelKey: 'business.bookingsTabCancelled'   },
];

// Which statuses each filter tab surfaces. "Upcoming" is confirmed-only because
// pending has its own tab; completed groups past outcomes, cancelled groups the
// dead-end states.
const TAB_STATUSES: Record<string, AppointmentStatus[]> = {
  pending:          ['pending'],
  upcoming:         ['confirmed'],
  awaiting_outcome: ['awaiting_outcome'],
  completed:        ['completed', 'no_show'],
  canceled:         ['canceled', 'expired'],
};

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessBookingsScreen: React.FC = () => {
  const { t }  = useTranslation();
  const theme  = useTheme();
  const router = useRouter();

  const [activeTab,    setActiveTab]    = useState('all');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [windowStart,  setWindowStart]  = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 }),
  );
  const [refreshing, setRefreshing] = useState(false);

  const { businessUser: _biz } = useBusinessAuthStore();

  // Fetch all bookings and filter client-side: tabs like "Upcoming" span more
  // than one DB status, which the server's exact-match ?status= can't express.
  const { bookings, isLoading, isError, refetch } = useBusinessBookings();

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const byTimeAsc = (a: BusinessBooking, b: BusinessBooking) =>
    new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();

  // 'all' tab: the selected day's bookings grouped into status sections.
  const dateFiltered = bookings.filter(
    (b) => new Date(b.startsAt).toDateString() === selectedDate.toDateString(),
  );
  const daySections = (
    [
      { statuses: ['pending'],               headerKey: 'business.bookingsPendingHeader'      },
      { statuses: ['confirmed'],             headerKey: 'business.bookingsUpcomingHeader'     },
      { statuses: ['awaiting_outcome'],      headerKey: 'business.bookingsNeedsReviewHeader'  },
      { statuses: ['completed', 'no_show'],  headerKey: 'business.bookingsCompletedTodayHeader' },
      { statuses: ['canceled', 'expired'],   headerKey: 'business.bookingsCancelledHeader'    },
    ] as { statuses: AppointmentStatus[]; headerKey: string }[]
  )
    .map((s) => ({
      headerKey: s.headerKey,
      items: dateFiltered.filter((b) => s.statuses.includes(b.status)).sort(byTimeAsc),
    }))
    .filter((s) => s.items.length > 0);

  // Status tabs: flat list filtered by the tab's status set.
  const tabFiltered = bookings
    .filter((b) => (TAB_STATUSES[activeTab] ?? []).includes(b.status))
    .sort(byTimeAsc);

  const shiftWindow = (dir: 1 | -1) =>
    setWindowStart((d) => addDays(d, dir * 5));

  return (
    <ScreenContainer padded={false}>
      <View style={{ flex: 1 }}>
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <BusinessHeader title={t('business.bookingsTitle')} paddingHorizontal={H_PAD} />

        {/* ── Status tabs ─────────────────────────────────────────────────── */}
        <TopTabs
          tabs={TABS.map((tab) => ({ key: tab.key, label: t(tab.labelKey) }))}
          activeKey={activeTab}
          onTabPress={setActiveTab}
          style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.md }}
        />

        {/* ── Date strip (day overview only) ──────────────────────────────── */}
        {activeTab === 'all' && (
          <View style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.md }}>
            <DateStrip
              windowStart={windowStart}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onPrevWindow={() => shiftWindow(-1)}
              onNextWindow={() => shiftWindow(1)}
            />
          </View>
        )}

        {/* ── List area ───────────────────────────────────────────────────── */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: H_PAD,
            paddingBottom: 100, // room for FAB
            flexGrow: 1,
          }}
        >
          {isError ? (
            <ErrorState onRetry={refetch} />
          ) : isLoading ? null : activeTab === 'all' ? (
            // ── Grouped view (selected day) ────────────────────────────────
            <>
              {daySections.length === 0 ? (
                <EmptyState
                  title={t('business.bookingsEmptyTitle')}
                  description={t('business.bookingsEmptyDay')}
                />
              ) : (
                daySections.map((section, i) => (
                  <View key={section.headerKey} style={i > 0 ? { marginTop: theme.spacing.xl } : undefined}>
                    <SectionHeader title={t(section.headerKey)} />
                    {section.items.map((b) => (
                      <BookingCard
                        key={b.id}
                        booking={b}
                        onPress={() => router.push(`/(business)/booking/${b.id}` as any)}
                      />
                    ))}
                  </View>
                ))
              )}
            </>
          ) : (
            // ── Flat filtered view ─────────────────────────────────────────
            <>
              {tabFiltered.length === 0 ? (
                <EmptyState
                  title={t('business.bookingsEmptyTitle')}
                  description={t('business.bookingsEmptyFilter')}
                />
              ) : (
                tabFiltered.map((b) => (
                  <BookingCard
                    key={b.id}
                    booking={b}
                    onPress={() =>
                      router.push(`/(business)/booking/${b.id}` as any)
                    }
                  />
                ))
              )}
            </>
          )}
        </ScrollView>

        {/* New booking */}
        <View style={styles.fab}>
          <FloatingActionButton
            accessibilityLabel={t('business.newBookingTitle')}
            icon={<Feather name="plus" size={24} color={theme.colors.textOnPrimary} />}
            onPress={() => router.push('/business-new-booking' as never)}
          />
        </View>
      </View>
    </ScreenContainer>
  );
};

// ── DateStrip ─────────────────────────────────────────────────────────────────

interface DateStripProps {
  windowStart:  Date;
  selectedDate: Date;
  onSelectDate: (d: Date) => void;
  onPrevWindow: () => void;
  onNextWindow: () => void;
}

function DateStrip({
  windowStart,
  selectedDate,
  onSelectDate,
  onPrevWindow,
  onNextWindow,
}: DateStripProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const days  = Array.from({ length: 5 }, (_, i) => addDays(windowStart, i));

  return (
    <Card padded={false}>
      <View style={styles.dateStrip}>
        <Pressable
          onPress={onPrevWindow}
          style={styles.calBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('business.bookingsPreviousDays')}
        >
          <Feather name="chevron-left" size={20} color={theme.colors.textSecondary} />
        </Pressable>

        {days.map((day) => {
          const active = isSameDay(day, selectedDate);
          return (
            <Pressable
              key={day.toISOString()}
              onPress={() => onSelectDate(day)}
              style={[
                styles.dayPill,
                {
                  borderRadius: theme.radii.xl,
                  backgroundColor: active
                    ? theme.colors.primary
                    : 'transparent',
                },
              ]}
            >
              <AppText
                variant="caption"
                style={{
                  color: active
                    ? theme.colors.textOnPrimary
                    : theme.colors.textSecondary,
                  fontSize: 11,
                }}
              >
                {format(day, 'EEE')}
              </AppText>
              <AppText
                variant="h4"
                style={{
                  color: active
                    ? theme.colors.textOnPrimary
                    : theme.colors.textPrimary,
                  lineHeight: 22,
                }}
              >
                {format(day, 'd')}
              </AppText>
            </Pressable>
          );
        })}

        <Pressable
          onPress={onNextWindow}
          style={styles.calBtn}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('business.bookingsNextDays')}
        >
          <Feather name="chevron-right" size={20} color={theme.colors.textSecondary} />
        </Pressable>
      </View>
    </Card>
  );
}

// ── BookingCard ───────────────────────────────────────────────────────────────

const SERVICE_META: (
  theme: ReturnType<typeof useTheme>,
) => Record<string, { icon: React.ComponentProps<typeof Feather>['name']; color: string }> =
  (theme) => ({
    'grooming-full': { icon: 'scissors',  color: theme.colors.primary    },
    'grooming-bath': { icon: 'scissors',  color: theme.colors.primary    },
    'nail-trim':     { icon: 'scissors',  color: theme.colors.primary    },
    consultation:    { icon: 'activity',  color: theme.colors.secondary  },
    vaccination:     { icon: 'shield',    color: theme.colors.success    },
    surgery:         { icon: 'activity',  color: theme.colors.secondary  },
    dental:          { icon: 'smile',     color: theme.colors.warning    },
    other:           { icon: 'briefcase', color: theme.colors.info       },
  });

function BookingCard({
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
  const badgeTone = statusMeta?.tone ?? 'primary';

  const meta =
    SERVICE_META(theme)[booking.service.category] ?? {
      icon: 'list' as const,
      color: theme.colors.textSecondary,
    };

  const birthDate: string | undefined = (booking.pet as any).birthDate;
  const breed = booking.pet.breed ?? booking.pet.species;
  const age   = birthDate
    ? `${new Date().getFullYear() - new Date(birthDate).getFullYear()} yrs`
    : '';

  const price = `$${(booking.service.priceCents / 100).toFixed(2)}`;

  return (
    <Card onPress={onPress} style={{ marginBottom: 12 }}>
      <View style={styles.cardRow}>
        {/* Pet avatar */}
        {(booking.pet as any).photoUrl ? (
          <Image
            source={{ uri: (booking.pet as any).photoUrl }}
            style={styles.avatar}
          />
        ) : (
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: theme.colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}
          >
            <AppText variant="h3" color="brand">
              {booking.pet.name.slice(0, 1)}
            </AppText>
          </View>
        )}

        {/* Info */}
        <View style={styles.infoCol}>
          {/* Name + verified */}
          <View style={styles.nameRow}>
            <AppText variant="h3">{booking.pet.name}</AppText>
            <Feather
              name="check-circle"
              size={16}
              color={theme.colors.primary}
              style={{ marginLeft: 6 }}
            />
          </View>

          {/* Breed + age */}
          <AppText variant="bodySm" color="secondary">
            {breed}
            {age ? ` • ${age}` : ''}
          </AppText>

          {/* Service */}
          <View style={styles.metaRow}>
            <Feather name={meta.icon} size={13} color={meta.color} />
            <AppText variant="bodySm" style={{ marginLeft: 6 }}>
              {booking.service.name}
            </AppText>
          </View>

          {/* Time */}
          <View style={styles.metaRow}>
            <Feather
              name="clock"
              size={13}
              color={theme.colors.textTertiary}
            />
            <AppText
              variant="caption"
              color="secondary"
              style={{ marginLeft: 6 }}
            >
              {format(new Date(booking.startsAt), 'h:mm a')} -{' '}
              {format(new Date(booking.endsAt), 'h:mm a')}
            </AppText>
          </View>
        </View>

        {/* Right: badge + chevron + price */}
        <View style={styles.rightCol}>
          <Badge label={badgeLabel} tone={badgeTone} />
          <Feather
            name="chevron-right"
            size={18}
            color={theme.colors.textTertiary}
          />
          <AppText variant="h4">{price}</AppText>
        </View>
      </View>
    </Card>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
  },
  dateStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  calBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPill: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    minWidth: 46,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingVertical: 4,
    gap: 4,
  },
});
