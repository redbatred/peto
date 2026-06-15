import React from 'react';
import { goBack } from '@/lib/goBack';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { format, differenceInYears } from 'date-fns';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { usePickImage } from '@/hooks/usePickImage';
import { ImageViewerModal } from '@/components/media/ImageViewerModal';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { IconButton } from '@/components/buttons/IconButton';
import { TopTabs, type TopTabItem } from '@/components/navigation/TopTabs';
import { Card } from '@/components/cards/Card';
import { AppointmentCard } from '@/components/cards/AppointmentCard';
import { ReminderCard } from '@/components/cards/ReminderCard';
import { MedicalRecordCard } from '@/components/cards/MedicalRecordCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppText } from '@/components/typography/AppText';
import { AppointmentsIcon, RemindersIcon, HealthRecordsIcon } from '@/components/icons';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useAppointments } from '@/store/AppointmentsContext';
import { useReminders } from '@/store/RemindersContext';
import { useMedicalRecords } from '@/store/MedicalRecordsContext';
import { useClinics } from '@/features/clinics/hooks/useClinics';
import { useUpdatePet } from './hooks/useUpdatePet';
import { useDeletePet } from './hooks/useDeletePet';
import { DeletePetModal } from './components/DeletePetModal';
import { DangerButton } from '@/components/buttons/DangerButton';
import { uploadPetPhoto } from '@/lib/uploadPetPhoto';
import type { Pet, Reminder } from '@/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function speciesIcon(species: Pet['species']): string {
  switch (species) {
    case 'cat':    return 'cat';
    case 'bird':   return 'dove';
    case 'rabbit': return 'paw';
    default:       return 'dog';
  }
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sortReminders(reminders: Reminder[]): Reminder[] {
  const order: Record<Reminder['status'], number> = { overdue: 0, upcoming: 1, done: 2 };
  return [...reminders].sort((a, b) => {
    const oa = order[a.status];
    const ob = order[b.status];
    if (oa !== ob) return oa - ob;
    // within same group: overdue/upcoming asc by dueAt, done desc
    const dir = oa === 2 ? -1 : 1;
    return dir * (new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());
  });
}

// ── Tabs config ───────────────────────────────────────────────────────────────

type TabKey = 'overview' | 'appointments' | 'reminders' | 'records';

const TAB_KEYS: { key: TabKey; labelKey: string }[] = [
  { key: 'overview',     labelKey: 'pets.tabOverview'     },
  { key: 'appointments', labelKey: 'pets.tabAppointments' },
  { key: 'reminders',    labelKey: 'pets.tabReminders'    },
  { key: 'records',      labelKey: 'pets.tabRecords'      },
];

// ── Sub-component: DetailRow ──────────────────────────────────────────────────

interface DetailRowProps {
  label: string;
  value: string;
  last?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, last }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.detailRow,
        !last && {
          borderBottomWidth: theme.borderWidths.hairline,
          borderBottomColor: theme.colors.divider,
        },
      ]}
    >
      <AppText variant="bodySm" color="secondary" style={styles.detailLabel}>
        {label}
      </AppText>
      <AppText variant="body" style={styles.detailValue}>
        {value}
      </AppText>
    </View>
  );
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface PetProfileScreenProps {
  petId: string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const PetProfileScreen: React.FC<PetProfileScreenProps> = ({ petId }) => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { pets,                          refetch: refetchPets          } = usePets();
  const { appointments: petAppointments, refetch: refetchAppointments  } = useAppointments(petId);
  const { reminders: petReminders,        refetch: refetchReminders     } = useReminders(petId);
  const { records: petRecords,            refetch: refetchRecords       } = useMedicalRecords(petId);
  const { clinics } = useClinics();
  const [activeTab, setActiveTab] = React.useState<TabKey>('overview');

  const pet = pets.find((p) => p.id === petId);
  const { updatePet } = useUpdatePet();
  const { deletePet, isPending: deleting } = useDeletePet();
  const [photoUploading, setPhotoUploading] = React.useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = React.useState(false);
  const pickImage = usePickImage();
  const [showDelete, setShowDelete] = React.useState(false);

  const [refreshing, setRefreshing] = React.useState(false);

  const tabs: TopTabItem[] = React.useMemo(
    () => TAB_KEYS.map((tab) => ({ key: tab.key, label: t(tab.labelKey) })),
    [t],
  );

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchPets(),
      refetchAppointments(),
      refetchReminders(),
      refetchRecords(),
    ]);
    setRefreshing(false);
  }, [refetchPets, refetchAppointments, refetchReminders, refetchRecords]);

  const handleConfirmDelete = () => {
    deletePet(petId, {
      onSuccess: () => {
        setShowDelete(false);
        goBack(router);
      },
    });
  };

  // Reusable picker: lets the user choose camera or library (in-app sheet).
  const handlePickPhoto = async () => {
    const uri = await pickImage({ aspect: [1, 1] });
    if (!uri) return;
    setPhotoUploading(true);
    try {
      const url = await uploadPetPhoto(uri);
      updatePet({ id: petId, photoUrl: url });
    } finally {
      setPhotoUploading(false);
    }
  };

  if (!pet) {
    return (
      <ScreenContainer padded={false}>
        <Header
          title={t('pets.petProfile')}
          onBack={() => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
        <View style={styles.notFound}>
          <AppText variant="body" color="secondary" align="center">
            {t('pets.petNotFound')}
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  // ── Derived data ────────────────────────────────────────────────────────────

  const avatarBg = pet.colorHex ?? theme.colors.primarySoft;

  const ageStr = pet.birthDate
    ? (() => {
        const yrs = differenceInYears(new Date(), new Date(pet.birthDate));
        return `${yrs} yrs`;
      })()
    : undefined;

  const heroSubtitle = [pet.breed, ageStr].filter(Boolean).join(' • ');

  const infoRows: { label: string; value: string }[] = [
    { label: t('pets.species'),     value: cap(pet.species) },
    { label: t('pets.breed'),       value: pet.breed || '-' },
    { label: t('pets.gender'),      value: cap(pet.gender) },
    { label: t('pets.dateOfBirth'), value: pet.birthDate ? format(new Date(pet.birthDate), 'dd MMM yyyy') : '-' },
    { label: t('pets.weight'),      value: pet.weightKg ? `${pet.weightKg} kg` : '-' },
    { label: t('pets.microchip'),   value: pet.microchipId || '-' },
  ];

  // ── Tab content ──────────────────────────────────────────────────────────────

  const renderTabContent = (): React.ReactNode => {
    switch (activeTab) {
      case 'overview': {
        return (
          <Animated.View entering={FadeInDown.delay(0).duration(350).springify()}>
            <Card padded={false} style={{ marginBottom: 12 }}>
              {infoRows.map((row, i) => (
                <DetailRow
                  key={row.label}
                  label={row.label}
                  value={row.value}
                  last={i === infoRows.length - 1}
                />
              ))}
            </Card>
            {pet.notes ? (
              <Card padded>
                <AppText variant="label" style={{ marginBottom: 6 }}>{t('pets.notes')}</AppText>
                <AppText variant="body">{pet.notes}</AppText>
              </Card>
            ) : null}
            <DangerButton
              label={t('pets.deletePet')}
              fullWidth
              style={{ marginTop: 8 }}
              onPress={() => setShowDelete(true)}
            />
          </Animated.View>
        );
      }

      case 'appointments': {
        const sorted = [...petAppointments].sort(
          (a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
        );
        if (sorted.length === 0) {
          return (
            <EmptyState
              icon={<AppointmentsIcon size={32} variant={theme.mode} />}
              title={t('pets.noAppointmentsTitle')}
              description={t('pets.noAppointmentsDescription')}
              actionLabel={t('pets.bookAppointment')}
              onActionPress={() =>
                router.push({ pathname: '/book-appointment', params: { petId } } as any)
              }
            />
          );
        }
        return (
          <Animated.View entering={FadeInDown.delay(0).duration(350).springify()} style={{ gap: 12 }}>
            {sorted.map((a) => (
              <AppointmentCard
                key={a.id}
                appointment={a}
                clinic={clinics.find((c) => c.id === a.clinicId)}
                onPress={() => router.push(`/appointment/${a.id}` as any)}
              />
            ))}
          </Animated.View>
        );
      }

      case 'reminders': {
        const sorted = sortReminders(petReminders);
        if (sorted.length === 0) {
          return (
            <EmptyState
              icon={<RemindersIcon size={32} variant={theme.mode} />}
              title={t('pets.noRemindersTitle')}
              description={t('pets.noRemindersDescription')}
              actionLabel={t('pets.addReminder')}
              onActionPress={() =>
                router.push({ pathname: '/add-reminder', params: { petId } } as any)
              }
            />
          );
        }
        return (
          <Animated.View entering={FadeInDown.delay(0).duration(350).springify()}>
            <Card padded={false}>
              {sorted.map((r, i) => (
                <ReminderCard
                  key={r.id}
                  reminder={r}
                  listItem
                  last={i === sorted.length - 1}
                  onPress={() => router.push(`/edit-reminder?id=${r.id}`)}
                />
              ))}
            </Card>
          </Animated.View>
        );
      }

      case 'records': {
        if (petRecords.length === 0) {
          return (
            <EmptyState
              icon={<HealthRecordsIcon size={32} variant={theme.mode} />}
              title={t('pets.noRecordsTitle')}
              description={t('pets.noRecordsDescription')}
              actionLabel={t('pets.addRecord')}
              onActionPress={() =>
                router.push({ pathname: '/add-record', params: { petId } } as any)
              }
            />
          );
        }
        const sorted = [...petRecords].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
        return (
          <Animated.View entering={FadeInDown.delay(0).duration(350).springify()} style={{ gap: 12 }}>
            {sorted.map((r) => (
              <MedicalRecordCard
                key={r.id}
                record={r}
                onPress={() => router.push(`/edit-record?id=${r.id}` as any)}
              />
            ))}
          </Animated.View>
        );
      }

      default:
        return null;
    }
  };

  return (
    <ScreenContainer padded={false}>
      {/* Fixed header */}
      <Animated.View entering={FadeInDown.delay(0).duration(400).springify()}>
        <Header
          title={pet.name}
          onBack={() => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
          rightSlot={
            <IconButton
              icon={<Feather name="edit-2" size={18} color={theme.colors.textPrimary} />}
              variant="ghost"
              size="sm"
              tone="neutral"
              accessibilityLabel={t('pets.editPet')}
              onPress={() =>
                router.push({ pathname: '/edit-pet', params: { petId: pet.id } } as any)
              }
            />
          }
        />
      </Animated.View>

      {/*
        Three direct children → stickyHeaderIndices={[1]} pins the tab bar
        once the hero scrolls out of view.
      */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {/* child 0: hero */}
        <View style={[styles.heroWrap, { paddingHorizontal: theme.spacing.lg }]}>
          <Animated.View entering={FadeInDown.delay(60).duration(400).springify()}>
            {/* Avatar + info row */}
            <View style={styles.heroRow}>
              {/* Avatar */}
              <Pressable
                // Tapping the photo opens it full-screen; with no photo yet it
                // opens the picker. The camera badge below always opens the picker.
                onPress={() => (pet.photoUrl ? setPhotoViewerOpen(true) : handlePickPhoto())}
                disabled={photoUploading}
                accessibilityLabel={pet.photoUrl ? t('pets.viewPhoto') : t('pets.changePhoto')}
                style={styles.avatarContainer}
              >
                <View
                  style={[
                    styles.avatar,
                    { backgroundColor: pet.photoUrl ? 'transparent' : avatarBg },
                  ]}
                >
                  {pet.photoUrl ? (
                    <Image source={{ uri: pet.photoUrl }} style={styles.avatar} />
                  ) : (
                    <FontAwesome5
                      name={speciesIcon(pet.species)}
                      size={36}
                      color="#ffffff"
                    />
                  )}
                  {photoUploading ? (
                    <View style={[styles.avatarOverlay, { borderRadius: 45 }]}>
                      <ActivityIndicator color="#fff" />
                    </View>
                  ) : null}
                </View>
                {/* Camera badge: separate tap target to change the photo */}
                {!photoUploading ? (
                  <Pressable
                    onPress={handlePickPhoto}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={t('pets.changePhoto')}
                    style={[styles.avatarBadge, { backgroundColor: theme.colors.primary }]}
                  >
                    <Feather name="camera" size={11} color="#fff" />
                  </Pressable>
                ) : null}
              </Pressable>

              {/* Info */}
              <View style={styles.heroInfo}>
                <AppText variant="h2" numberOfLines={1}>{pet.name}</AppText>
                {heroSubtitle ? (
                  <AppText
                    variant="bodySm"
                    color="secondary"
                    numberOfLines={1}
                    style={{ marginTop: 2 }}
                  >
                    {heroSubtitle}
                  </AppText>
                ) : null}
                {pet.weightKg ? (
                  <View style={{ marginTop: 6, flexDirection: 'row' }}>
                    <View
                      style={[
                        styles.weightPill,
                        {
                          borderRadius: theme.radii.pill,
                          backgroundColor: theme.colors.surface,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                        {`${pet.weightKg} kg`}
                      </AppText>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Quick action chips */}
            <View style={styles.chipsRow}>
              {/* Chip: Book Appointment */}
              <Pressable
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
                onPress={() => router.push({ pathname: '/book-appointment', params: { petId: pet.id } } as any)}
              >
                <Feather name="calendar" size={14} color={theme.colors.textSecondary} />
                <AppText variant="bodySm" color="secondary">{t('pets.bookAppointment')}</AppText>
              </Pressable>

              {/* Chip: Add Reminder */}
              <Pressable
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/add-reminder',
                    params: { petId: pet.id },
                  } as any)
                }
              >
                <Feather name="bell" size={14} color={theme.colors.textSecondary} />
                <AppText variant="bodySm" color="secondary">{t('pets.addReminder')}</AppText>
              </Pressable>

              {/* Chip: Passport */}
              <Pressable
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/passport/[petId]',
                    params: { petId: pet.id },
                  } as any)
                }
              >
                <Feather name="book-open" size={14} color={theme.colors.textSecondary} />
                <AppText variant="bodySm" color="secondary">{t('pets.passport')}</AppText>
              </Pressable>
            </View>
          </Animated.View>
        </View>

        {/* child 1: sticky tab bar */}
        <View
          style={[
            styles.tabsBar,
            {
              backgroundColor: theme.colors.background,
              borderBottomColor: theme.colors.divider,
              paddingHorizontal: theme.spacing.lg,
            },
          ]}
        >
          <TopTabs
            tabs={tabs}
            activeKey={activeTab}
            onTabPress={(k) => setActiveTab(k as TabKey)}
          />
        </View>

        {/* child 2: tab content */}
        <View style={[styles.tabContent, { paddingHorizontal: theme.spacing.lg }]}>
          {renderTabContent()}
        </View>
      </ScrollView>

      <DeletePetModal
        visible={showDelete}
        petName={pet.name}
        petSpecies={pet.species}
        onKeep={() => setShowDelete(false)}
        onConfirm={handleConfirmDelete}
        isSubmitting={deleting}
      />

      {photoViewerOpen && pet.photoUrl ? (
        <ImageViewerModal uri={pet.photoUrl} onClose={() => setPhotoViewerOpen(false)} />
      ) : null}
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 48,
  },
  heroWrap: {
    paddingTop: 8,
    paddingBottom: 20,
  },
  heroRow: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
  },
  avatarContainer: {
    width: 90,
    height: 90,
    // no overflow: hidden - badge renders outside
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInfo: {
    flex: 1,
  },
  weightPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 16,
  },
  chip: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  tabsBar: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabContent: {
    paddingTop: 20,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  detailLabel: {
    flex: 1,
  },
  detailValue: {
    flex: 2,
    textAlign: 'right',
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

