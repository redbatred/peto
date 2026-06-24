import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { FadeInOnMount } from '@/components/layout/FadeInOnMount';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { AppointmentCard } from '@/components/cards/AppointmentCard';
import { Card } from '@/components/cards/Card';
import { VaccineCard } from '@/components/cards/VaccineCard';
import { ReminderCard } from '@/components/cards/ReminderCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppText } from '@/components/typography/AppText';
import {
  VetCareIcon,
  GroomingIcon,
  PetPassportIcon,
  RemindersIcon,
  AppointmentsIcon,
  HealthRecordsIcon,
  MyPetsIcon,
} from '@/components/icons';
import { BowlFoodIcon } from 'phosphor-react-native';
import { useTheme } from '@/theme';
import { resolveToneColors, type QuickActionTone } from '@/utils/toneUtils';
import type { Reminder, Vaccine } from '@/types';
import { HomeHeader } from './components/HomeHeader';
import { PetChatBubble } from '@/components/buttons/PetChatBubble';
import { useConversations } from '@/features/chat/hooks';
import { useRequireAuth } from '@/lib/auth/AuthPromptProvider';
import { HomePetRow } from './components/HomePetRow';
import { QuickActionPill } from './components/QuickActionPill';
import { usePets } from '@/store/PetsContext';
import { useVaccines } from '@/store/VaccinesContext';
import { useReminders } from '@/store/RemindersContext';
import { useAppointments } from '@/store/AppointmentsContext';
import { isUpcomingStatus } from '@/features/appointments/status';
import { useClinics }      from '@/features/clinics/hooks/useClinics';
import { usePassports }    from '@/store/PassportContext';
import { useAuthStore }    from '@/store/authStore';
import { useMarkVaccineAdministered } from '@/features/vaccines/hooks/useMarkVaccineAdministered';

// ── Types ─────────────────────────────────────────────────────────────────────

type CareItem =
  | { kind: 'vaccine';  data: Vaccine }
  | { kind: 'reminder'; data: Reminder };

interface QuickAction {
  id: string;
  labelKey: string;
  renderIcon: (sz: number, c: string, v: 'light' | 'dark') => React.ReactNode;
  tone: QuickActionTone;
}

// ── Static data ───────────────────────────────────────────────────────────────

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'food',
    labelKey: 'storefront.catFood',
    renderIcon: (sz, c) => <BowlFoodIcon size={sz} color={c} weight="duotone" />,
    tone: 'accent',
  },
  {
    id: 'vet',
    labelKey: 'misc.bookVet',
    renderIcon: (sz, c, v) => <VetCareIcon size={sz} color={c} variant={v} />,
    tone: 'primary',
  },
  {
    id: 'grooming',
    labelKey: 'misc.grooming',
    renderIcon: (sz, c, v) => <GroomingIcon size={sz} color={c} variant={v} />,
    tone: 'accent',
  },
  {
    id: 'passport',
    labelKey: 'misc.petPassport',
    renderIcon: (sz, c, v) => <PetPassportIcon size={sz} color={c} variant={v} />,
    tone: 'secondary',
  },
  {
    id: 'reminders',
    labelKey: 'misc.reminders',
    renderIcon: (sz, c, v) => <RemindersIcon size={sz} color={c} variant={v} />,
    tone: 'primary',
  },
];

// ── Screen ────────────────────────────────────────────────────────────────────

export const HomeScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { requireAuth } = useRequireAuth();
  const [refreshing, setRefreshing] = React.useState(false);
  const { pets,         refetch: refetchPets         } = usePets();
  const { vaccines,     refetch: refetchVaccines     } = useVaccines();
  const { reminders,    refetch: refetchReminders    } = useReminders();
  const { appointments, refetch: refetchAppointments } = useAppointments();
  const { clinics }      = useClinics();
  const { passports }    = usePassports();
  const { data: conversations } = useConversations();
  const user             = useAuthStore((s) => s.user);

  const unreadMessages = (conversations ?? []).reduce((sum, c) => sum + c.unreadCount, 0);
  const { markAdministered, pendingId: adminPendingId } = useMarkVaccineAdministered();

  // Derived data
  const passportPetIds = React.useMemo(
    () => new Set(passports.map((p) => p.petId)),
    [passports],
  );

  const upcomingAppt   = appointments.find((a) => isUpcomingStatus(a.status));
  const upcomingClinic = upcomingAppt
    ? clinics.find((c) => c.id === upcomingAppt.clinicId)
    : undefined;

  const careItems: CareItem[] = React.useMemo(() => {
    const overdueVax  = vaccines
      .filter((v) => v.status === 'overdue')
      .map((v): CareItem => ({ kind: 'vaccine',  data: v }));
    const overdueRem  = reminders
      .filter((r) => r.status === 'overdue')
      .map((r): CareItem => ({ kind: 'reminder', data: r }));
    const upcomingVax = vaccines
      .filter((v) => v.status === 'upcoming')
      .map((v): CareItem => ({ kind: 'vaccine',  data: v }));
    const upcomingRem = reminders
      .filter((r) => r.status === 'upcoming')
      .map((r): CareItem => ({ kind: 'reminder', data: r }));
    return [...overdueVax, ...overdueRem, ...upcomingVax, ...upcomingRem].slice(0, 3);
  }, [vaccines, reminders]);

  const hasOverdue = careItems.some(
    (i) =>
      (i.kind === 'vaccine'  && i.data.status === 'overdue') ||
      (i.kind === 'reminder' && i.data.status === 'overdue'),
  );

  const subtitle = `${t(pets.length === 1 ? 'misc.petCount_one' : 'misc.petCount_other', { count: pets.length })} · ${t('misc.upcomingCount', {
    count: appointments.filter((a) => isUpcomingStatus(a.status)).length,
  })}`;

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchPets(),
      refetchVaccines(),
      refetchReminders(),
      refetchAppointments(),
    ]);
    setRefreshing(false);
  }, [refetchPets, refetchVaccines, refetchReminders, refetchAppointments]);

  return (
    <ScreenContainer padded={false}>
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
        {/* Header */}
        <FadeInOnMount delay={0} duration={450}>
          <HomeHeader
            fullName={user?.fullName ?? ''}
            avatarUrl={user?.avatarUrl}
            subtitle={subtitle}
            hasUnread={hasOverdue}
            onNotificationsPress={() =>
              requireAuth(() => router.push('/notifications' as unknown as Href), {
                title: t('misc.signInForNotificationsTitle'),
                message: t('misc.signInForNotificationsMsg'),
              })
            }
          />
        </FadeInOnMount>

        {/* My Pets */}
        <FadeInOnMount delay={80} duration={450} style={styles.section}>
          <SectionHeader
            title={t('home.myPets')}
            actionLabel={t('common.seeAll')}
            onActionPress={() => router.push('/(tabs)/pets' as unknown as Href)}
          />
          <HomePetRow
            pets={pets}
            passportPetIds={passportPetIds}
            onAddPress={() =>
              requireAuth(() => router.push('/add-pet' as any), {
                title: t('misc.signInToAddPetTitle'),
                message: t('misc.signInToAddPetMsg'),
              })
            }
            onPetPress={(pet) =>
              // cast resolves once `expo start` generates .expo/types for this route
              router.push({ pathname: '/pet/[id]', params: { id: pet.id } } as unknown as Href)
            }
          />
        </FadeInOnMount>

        {/* Quick Actions - horizontal scrollable pills */}
        <FadeInOnMount delay={160} duration={450} style={styles.section}>
          <SectionHeader title={t('home.quickActions')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickScroll}
          >
            {QUICK_ACTIONS.map((a, i) => {
              const { fg } = resolveToneColors(a.tone, theme);

              // Resolve onPress per action id. Every action always navigates
              // somewhere sensible (never a dead tap).
              let onPress: () => void;
              switch (a.id) {
                case 'food':
                  onPress = () =>
                    router.push({ pathname: '/(tabs)/vets', params: { productType: 'food' } } as unknown as Href);
                  break;
                case 'vet':
                  onPress = () =>
                    requireAuth(() =>
                      router.push({ pathname: '/book-appointment', params: { type: 'vet' } } as any),
                    );
                  break;
                case 'grooming':
                  onPress = () =>
                    requireAuth(() =>
                      router.push({ pathname: '/book-appointment', params: { type: 'grooming' } } as any),
                    );
                  break;
                case 'passport': {
                  // Open an existing passport, else a pet (to issue one), else the
                  // Pets tab (to add the first pet).
                  const petId = passports[0]?.petId ?? pets[0]?.id;
                  onPress = petId
                    ? () =>
                        router.push({
                          pathname: '/passport/[petId]',
                          params: { petId },
                        } as unknown as Href)
                    : () => router.push('/(tabs)/pets' as unknown as Href);
                  break;
                }
                case 'reminders':
                  onPress = () => router.push('/(tabs)/reminders' as unknown as Href);
                  break;
                default:
                  onPress = () => {};
              }

              return (
                <QuickActionPill
                  key={a.id}
                  label={t(a.labelKey)}
                  tone={a.tone}
                  index={i}
                  icon={a.renderIcon(26, fg, theme.mode)}
                  onPress={onPress}
                />
              );
            })}
          </ScrollView>
        </FadeInOnMount>

        {/* Upcoming Visit */}
        <FadeInOnMount delay={240} duration={450} style={styles.section}>
          <SectionHeader
            title={t('misc.upcomingVisit')}
            actionLabel={t('common.seeAll')}
            onActionPress={() => router.push('/(tabs)/appointments' as unknown as Href)}
          />
          {upcomingAppt ? (
            <AppointmentCard
              appointment={upcomingAppt}
              clinic={upcomingClinic}
              onPress={() => router.push(`/appointment/${upcomingAppt.id}` as any)}
            />
          ) : (
            <EmptyState
              icon={<AppointmentsIcon size={28} variant={theme.mode} />}
              title={t('misc.noUpcomingVisits')}
              description={t('misc.noUpcomingVisitsDesc')}
              actionLabel={t('misc.bookNow')}
              onActionPress={() =>
                requireAuth(() => router.push('/book-appointment' as any), {
                  title: t('misc.signInToBookTitle'),
                  message: t('misc.signInToBookMsg'),
                })
              }
            />
          )}
        </FadeInOnMount>

        {/* Care & Vaccines */}
        <FadeInOnMount delay={320} duration={450} style={styles.section}>
          <SectionHeader
            title={t('misc.careAndVaccines')}
            actionLabel={t('common.seeAll')}
            onActionPress={() => router.push('/(tabs)/reminders' as unknown as Href)}
          />
          {careItems.length > 0 ? (
            <View style={styles.careList}>
              {careItems.map((item) =>
                item.kind === 'vaccine' ? (
                  <VaccineCard
                    key={item.data.id}
                    vaccine={item.data}
                    onPress={() => router.push(`/edit-vaccine?id=${item.data.id}` as any)}
                    onAdministeredPress={
                      adminPendingId !== item.data.id && item.data.status !== 'completed'
                        ? () => markAdministered(item.data.id)
                        : undefined
                    }
                  />
                ) : (
                  <ReminderCard
                    key={item.data.id}
                    reminder={item.data}
                    onPress={() => router.push(`/edit-reminder?id=${item.data.id}` as any)}
                  />
                ),
              )}
            </View>
          ) : (
            <EmptyState
              icon={<HealthRecordsIcon size={28} variant={theme.mode} />}
              title={t('misc.careUpToDate')}
              description={t('misc.careUpToDateDesc')}
            />
          )}
        </FadeInOnMount>

        {/* Footer */}
        <FadeInOnMount delay={400} duration={450} style={styles.footer}>
          <MyPetsIcon size={16} color={theme.colors.textSecondary} variant={theme.mode} />
          <AppText variant="caption" color="secondary" style={styles.footerText}>
            {t('misc.homeFooterTagline')}
          </AppText>
        </FadeInOnMount>
      </ScrollView>

      {/* Cute floating chat bubble (replaces the old header chat icon) */}
      <PetChatBubble
        unreadCount={unreadMessages}
        onPress={() =>
          requireAuth(() => router.push('/messages' as unknown as Href), {
            title: t('misc.signInToMessageTitle'),
            message: t('misc.signInToMessageMsg'),
          })
        }
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    paddingTop: 16,
    paddingBottom: 48,
  },
  section: {
    marginTop: 28,
  },
  quickScroll: {
    gap: 12,
    paddingRight: 4,
    paddingBottom: 6,
  },
  footer: {
    marginTop: 36,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    letterSpacing: 0.3,
  },
  careList: {
    gap: 10,
  },
});
