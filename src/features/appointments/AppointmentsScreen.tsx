import React from 'react';
import { Image, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { format, isToday, isTomorrow, startOfDay } from 'date-fns';
import { PlusIcon } from 'phosphor-react-native';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { TopTabs, type TopTabItem } from '@/components/navigation/TopTabs';
import { AppointmentCard } from '@/components/cards/AppointmentCard';
import { FloatingActionButton } from '@/components/buttons/FloatingActionButton';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { AppText } from '@/components/typography/AppText';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { useAppointments } from '@/store/AppointmentsContext';
import { usePets } from '@/store/PetsContext';
import { useClinics } from '@/features/clinics/hooks/useClinics';
import { useRequireAuth } from '@/lib/auth/AuthPromptProvider';
import { useAuthStore } from '@/store/authStore';
import { GuestGate } from '@/components/feedback/GuestGate';
import { useCancelAppointment } from './hooks/useCancelAppointment';
import type { Appointment } from '@/types';
import { CancelAppointmentModal } from './components/CancelAppointmentModal';
import { UPCOMING_STATUSES, PAST_STATUSES, CANCELLED_STATUSES, isUpcomingStatus } from './status';

// ── Types ─────────────────────────────────────────────────────────────────────

type TabKey = 'upcoming' | 'past' | 'cancelled';

interface DateGroup {
  dateLabel: string;
  items: Appointment[];
}

// ── Constants ─────────────────────────────────────────────────────────────────

const VISITS_ILLUSTRATION = require('../../../public/assets/visits.png');

type TFn = (key: string) => string;

const buildTabs = (t: TFn): TopTabItem[] => [
  { key: 'upcoming',  label: t('visits.upcoming')  },
  { key: 'past',      label: t('visits.past')      },
  { key: 'cancelled', label: t('visits.cancelled') },
];

const buildEmptyCopy = (
  t: TFn,
): Record<TabKey, { title: string; description: string }> => ({
  upcoming:  {
    title: t('visits.emptyUpcomingTitle'),
    description: t('visits.emptyUpcomingDescription'),
  },
  past: {
    title: t('visits.emptyPastTitle'),
    description: t('visits.emptyPastDescription'),
  },
  cancelled: {
    title: t('visits.emptyCancelledTitle'),
    description: t('visits.emptyCancelledDescription'),
  },
});

const buildAppointmentTypeLabel = (t: TFn): Record<Appointment['type'], string> => ({
  vet: t('visits.typeVet'),
  grooming: t('visits.typeGrooming'),
});

// ── Helpers ───────────────────────────────────────────────────────────────────

function dateLabel(isoDate: string, t: TFn): string {
  const d = new Date(isoDate);
  if (isToday(d))     return t('common.today');
  if (isTomorrow(d))  return t('common.tomorrow');
  return format(d, 'EEE, d MMM');
}

function groupByDate(appointments: Appointment[], t: TFn): DateGroup[] {
  const buckets = new Map<string, Appointment[]>();

  for (const a of appointments) {
    const key = startOfDay(new Date(a.startsAt)).toISOString();
    const existing = buckets.get(key);
    if (existing) {
      existing.push(a);
    } else {
      buckets.set(key, [a]);
    }
  }

  return Array.from(buckets.entries()).map(([key, items]) => ({
    dateLabel: dateLabel(key, t),
    items,
  }));
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const AppointmentsScreen: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { appointments, isLoading, isError, refetch } = useAppointments();
  const { pets } = usePets();
  const { clinics } = useClinics();
  const { cancelAppointment, isPending: cancelling } = useCancelAppointment();
  const { requireAuth } = useRequireAuth();
  const isGuest = useAuthStore((s) => s.isGuest);

  const tabs = React.useMemo(() => buildTabs(t), [t]);
  const emptyCopy = React.useMemo(() => buildEmptyCopy(t), [t]);
  const appointmentTypeLabel = React.useMemo(() => buildAppointmentTypeLabel(t), [t]);

  const handleBook = () =>
    requireAuth(() => router.push('/book-appointment' as unknown as Href), {
      title: t('visits.signInToBookTitle'),
      message: t('visits.signInToBookMessage'),
    });
  const [activeTab, setActiveTab] = React.useState<TabKey>('upcoming');
  const [appointmentToCancel, setAppointmentToCancel] = React.useState<Appointment | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const clinicById = React.useMemo(
    () => new Map(clinics.map((c) => [c.id, c])),
    [clinics],
  );

  const petById = React.useMemo(
    () => new Map(pets.map((p) => [p.id, p])),
    [pets],
  );

  const groups = React.useMemo<DateGroup[]>(() => {
    let filtered: Appointment[];

    if (activeTab === 'upcoming') {
      filtered = appointments
        .filter((a) => UPCOMING_STATUSES.includes(a.status))
        .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    } else if (activeTab === 'past') {
      filtered = appointments
        .filter((a) => PAST_STATUSES.includes(a.status))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
    } else {
      filtered = appointments
        .filter((a) => CANCELLED_STATUSES.includes(a.status))
        .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
    }

    return groupByDate(filtered, t);
  }, [activeTab, appointments, t]);

  const isEmpty = groups.length === 0;

  // Flat index counter used for continuous stagger across all groups
  let flatIndex = 0;

  if (isGuest) {
    return (
      <GuestGate
        title={t('tabs.visits')}
        icon="calendar"
        headline={t('visits.guestHeadline')}
        message={t('visits.guestMessage')}
      />
    );
  }

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('visits.title')} style={{ paddingHorizontal: theme.spacing.lg }} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (isError) {
    return (
      <ScreenContainer padded={false}>
        <Header title={t('visits.title')} style={{ paddingHorizontal: theme.spacing.lg }} />
        <ErrorState onRetry={refetch} />
      </ScreenContainer>
    );
  }

  const selectedPet = appointmentToCancel
    ? petById.get(appointmentToCancel.petId)
    : undefined;

  const handleConfirmCancel = () => {
    if (!appointmentToCancel) return;
    cancelAppointment(appointmentToCancel.id, {
      onSuccess: () => setAppointmentToCancel(null),
    });
  };

  return (
    <ScreenContainer padded={false}>
      {/* Header */}
      <Animated.View entering={FadeInDown.delay(0).duration(400).springify()}>
        <Header
          title={t('visits.title')}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
      </Animated.View>

      {/* Tab bar */}
      <Animated.View
        entering={FadeInDown.delay(60).duration(400).springify()}
        style={[
          styles.tabsBar,
          {
            borderBottomColor: theme.colors.divider,
            paddingHorizontal: theme.spacing.lg,
          },
        ]}
      >
        <TopTabs
          tabs={tabs}
          activeKey={activeTab}
          onTabPress={(key) => setActiveTab(key as TabKey)}
        />
      </Animated.View>

      {isEmpty ? (
        <View style={styles.emptyWrap}>
          <Image
            source={VISITS_ILLUSTRATION}
            style={styles.emptyIllustration}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
          <AppText variant="h3" align="center" style={{ marginTop: 8 }}>
            {emptyCopy[activeTab].title}
          </AppText>
          <AppText variant="body" color="secondary" align="center" style={{ marginTop: 6 }}>
            {emptyCopy[activeTab].description}
          </AppText>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Calendar illustration stays in the background; visit cards cover it */}
          <View pointerEvents="none" style={styles.bgLayer}>
            <Image
              source={VISITS_ILLUSTRATION}
              style={styles.bgIllustration}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: theme.spacing.lg },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
            />
          }
        >
          <Animated.View
            key={activeTab}
            entering={FadeInDown.delay(0).duration(300).springify()}
          >
            {groups.map((group) => (
              <View key={group.dateLabel} style={styles.group}>
                <SectionHeader title={group.dateLabel} />
                {group.items.map((apt) => {
                  const delay = 80 + flatIndex * 55;
                  flatIndex += 1;
                  return (
                    <Animated.View
                      key={apt.id}
                      entering={FadeInDown.delay(delay).duration(400).springify()}
                      style={styles.cardWrap}
                      // Android renders an elevated view's shadow as a black box
                      // while its opacity animates in; off-screen compositing
                      // makes the shadow fade with the card instead of flashing.
                      needsOffscreenAlphaCompositing
                    >
                      <AppointmentCard
                        appointment={apt}
                        clinic={clinicById.get(apt.clinicId)}
                        pet={petById.get(apt.petId)}
                        onPress={() => router.push(`/appointment/${apt.id}`)}
                        onCancelPress={
                          activeTab === 'upcoming' && !cancelling
                            ? () => setAppointmentToCancel(apt)
                            : undefined
                        }
                      />
                    </Animated.View>
                  );
                })}
              </View>
            ))}
          </Animated.View>
        </ScrollView>
        </View>
      )}

      <FloatingActionButton
        accessibilityLabel={t('booking.title')}
        icon={<PlusIcon size={26} color={theme.colors.textOnPrimary} weight="bold" />}
        onPress={handleBook}
      />

      <CancelAppointmentModal
        visible={!!appointmentToCancel}
        appointmentTypeLabel={
          appointmentToCancel ? appointmentTypeLabel[appointmentToCancel.type] : t('visits.title')
        }
        startsAt={appointmentToCancel?.startsAt ?? new Date().toISOString()}
        petName={selectedPet?.name}
        petPhotoUrl={selectedPet?.photoUrl}
        onKeep={() => setAppointmentToCancel(null)}
        onConfirmCancel={handleConfirmCancel}
        isSubmitting={cancelling}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  tabsBar: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scroll: {
    paddingTop: 20,
    paddingBottom: 120,
  },
  group: {
    marginBottom: 24,
  },
  cardWrap: {
    marginBottom: 10,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyIllustration: {
    width: 210,
    height: 210,
  },
  bgLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgIllustration: {
    width: 250,
    height: 250,
    opacity: 0.5,
  },
});
