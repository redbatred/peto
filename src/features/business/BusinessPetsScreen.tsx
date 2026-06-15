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
import { Feather } from '@expo/vector-icons';
import {
  format,
  isToday,
  isTomorrow,
  differenceInYears,
  differenceInMonths,
} from 'date-fns';

import { useTheme } from '@/theme';
import { useBusinessPets } from './hooks/useBusinessPets';
import { BusinessHeader } from './components/BusinessHeader';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { BusinessStatCard } from './components/BusinessStatCard';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { TopTabs } from '@/components/navigation/TopTabs';
import { SearchInput } from '@/components/inputs/SearchInput';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import type { BusinessPet } from '@/types';

const BUSINESS_PETS_ILLUSTRATION = require('../../../public/assets/business-pets.png');

const H_PAD = 20;

// ── Helpers ───────────────────────────────────────────────────────────────────

function ageLabel(birthDate?: string): string {
  if (!birthDate) return '';
  const dob = new Date(birthDate);
  const years = differenceInYears(new Date(), dob);
  if (years >= 1) return `${years} yr${years !== 1 ? 's' : ''}`;
  const months = differenceInMonths(new Date(), dob);
  return `${months} mo`;
}

type TFn = ReturnType<typeof useTranslation>['t'];

function bookingChipLabel(pet: BusinessPet, t: TFn): { label: string; upcoming: boolean } | null {
  if (pet.nextBookingAt) {
    const d = new Date(pet.nextBookingAt);
    let day = t('business.petsUpcoming');
    if (isToday(d)) day = t('common.today');
    else if (isTomorrow(d)) day = t('common.tomorrow');
    else day = format(d, 'EEE');
    return { label: t('business.petsUpcomingChip', { day, time: format(d, 'h:mm a') }), upcoming: true };
  }
  if (pet.lastBookingAt) {
    const d = new Date(pet.lastBookingAt);
    let day = format(d, 'MMM d');
    if (isToday(d)) day = t('common.today');
    else if (isTomorrow(new Date(d.getTime() + 86400000))) day = t('common.yesterday');
    return { label: t('business.petsLastBookingChip', { day }), upcoming: false };
  }
  return null;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessPetsScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();

  const [activeSpecies, setActiveSpecies] = useState('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const { pets, isLoading, isError, refetch } = useBusinessPets();

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // Counts for tab labels
  const dogCount   = pets.filter((p) => p.species.toLowerCase() === 'dog').length;
  const catCount   = pets.filter((p) => p.species.toLowerCase() === 'cat').length;
  const otherCount = pets.filter((p) => !['dog', 'cat'].includes(p.species.toLowerCase())).length;

  const TABS = [
    { key: 'all',   label: t('business.petsTabAll',    { count: pets.length }) },
    { key: 'dog',   label: t('business.petsTabDogs',   { count: dogCount })    },
    { key: 'cat',   label: t('business.petsTabCats',   { count: catCount })    },
    { key: 'other', label: t('business.petsTabOthers', { count: otherCount })  },
  ];

  const filtered = pets
    .filter((p) =>
      activeSpecies === 'all' ||
      (activeSpecies === 'other'
        ? !['dog', 'cat'].includes(p.species.toLowerCase())
        : p.species.toLowerCase() === activeSpecies),
    )
    .filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  // Stats
  const avgRatingAll = pets.length
    ? pets.filter((p) => p.avgRating).reduce((s, p) => s + (p.avgRating ?? 0), 0) /
      (pets.filter((p) => p.avgRating).length || 1)
    : 0;
  const returnRate = pets.length
    ? Math.round((pets.filter((p) => p.totalBookings > 1).length / pets.length) * 100)
    : 0;
  const todayCount = pets.filter(
    (p) => p.nextBookingAt && isToday(new Date(p.nextBookingAt)),
  ).length;

  const STATS = [
    { icon: 'heart',        tone: 'primary'   as const, value: `${pets.length}`,            label: t('business.petsStatTotal')   },
    { icon: 'calendar', tone: 'secondary' as const, value: `${todayCount}`,            label: t('business.petsStatTodayBookings') },
    { icon: 'star',   tone: 'accent'    as const, value: avgRatingAll ? avgRatingAll.toFixed(1) : '-', label: t('business.petsStatAvgRating') },
    { icon: 'trending-up', tone: 'success' as const, value: `${returnRate}%`,          label: t('business.petsStatReturnRate')    },
  ];

  return (
    <ScreenContainer padded={false}>
      <BusinessHeader title={t('business.petsTitle')} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* ── Banner ───────────────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.lg }}>
          <Card
            style={[
              styles.banner,
              { backgroundColor: theme.colors.primarySoft },
            ]}
            padded={false}
          >
            <View style={styles.bannerContent}>
              {/* Decorative illustration sits behind the text (absolute, so it can
                  grow without ever squeezing the copy). */}
              <Image
                source={BUSINESS_PETS_ILLUSTRATION}
                style={styles.bannerIllustration}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              <View style={styles.bannerText}>
                <AppText variant="h1" style={{ lineHeight: 28 }}>
                  {t('business.petsBannerLine1')}
                </AppText>
                <AppText variant="h1" color="brand" style={{ lineHeight: 28 }}>
                  {t('business.petsBannerLine2')}
                </AppText>
                <AppText variant="body" color="secondary" style={{ marginTop: 6 }}>
                  {t('business.petsBannerSubtitle')}
                </AppText>
              </View>
            </View>
          </Card>
        </View>

        {/* ── Stats ────────────────────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: H_PAD,
            gap: 12,
            alignItems: 'flex-start',
          }}
          style={{ marginBottom: theme.spacing.md }}
        >
          {STATS.map((s) => (
            <BusinessStatCard
              key={s.label}
              icon={s.icon as any}
              color={theme.colors[s.tone]}
              value={s.value}
              label={s.label}
              width={160}
            />
          ))}
        </ScrollView>

        {/* ── Species filter ───────────────────────────────────────────────── */}
        <TopTabs
          tabs={TABS}
          activeKey={activeSpecies}
          onTabPress={setActiveSpecies}
          style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.md }}
        />

        {/* ── Search ───────────────────────────────────────────────────────── */}
        <View style={{ paddingHorizontal: H_PAD, marginBottom: theme.spacing.lg }}>
          <SearchInput
            placeholder={t('business.petsSearchPlaceholder')}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {/* ── Pet list ─────────────────────────────────────────────────────── */}
        {isError ? (
          <ErrorState onRetry={refetch} />
        ) : isLoading ? null : filtered.length === 0 ? (
          <EmptyState
            title={t('business.petsEmptyTitle')}
            description={search ? t('business.petsNoMatch', { query: search }) : t('business.petsEmptyDescription')}
          />
        ) : (
          <View style={{ paddingHorizontal: H_PAD, gap: 12 }}>
            {filtered.map((pet) => (
              <PetCard key={pet.id} pet={pet} />
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

// ── PetCard ───────────────────────────────────────────────────────────────────

function PetCard({ pet }: { pet: BusinessPet }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const chip = bookingChipLabel(pet, t);
  const age  = ageLabel(pet.birthDate);

  const details = [pet.breed ?? pet.species, age, pet.gender]
    .filter(Boolean)
    .join(' • ');

  return (
    <Card>
      <View style={styles.cardRow}>
        {/* Avatar */}
        {pet.photoUrl ? (
          <Image source={{ uri: pet.photoUrl }} style={styles.petAvatar} />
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
            <AppText variant="h2" color="brand">
              {pet.name.slice(0, 1)}
            </AppText>
          </View>
        )}

        {/* Info */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <AppText variant="h3">{pet.name}</AppText>
            <Feather
              name="check-circle"
              size={15}
              color={theme.colors.primary}
              style={{ marginLeft: 5 }}
            />
          </View>

          <AppText variant="bodySm" color="secondary">{details}</AppText>

          {chip && (
            <View
              style={[
                styles.chip,
                {
                  backgroundColor: chip.upcoming
                    ? theme.colors.primarySoft
                    : theme.colors.surface,
                  borderRadius: theme.radii.sm,
                },
              ]}
            >
              <Feather
                name="calendar"
                size={12}
                color={chip.upcoming ? theme.colors.primary : theme.colors.textSecondary}
              />
              <AppText
                variant="caption"
                style={{
                  marginLeft: 5,
                  color: chip.upcoming ? theme.colors.primary : theme.colors.textSecondary,
                }}
              >
                {chip.label}
              </AppText>
            </View>
          )}

          <View style={styles.metaRow}>
            <Feather name="star" size={13} color="#F5A623" />
            <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
              {pet.avgRating?.toFixed(1) ?? '-'}
            </AppText>
            <View style={styles.dot} />
            <Feather name="file-text" size={13} color={theme.colors.success} />
            <AppText
              variant="caption"
              style={{ marginLeft: 4, color: theme.colors.success }}
            >
              {t('business.petsRecordsUpToDate')}
            </AppText>
          </View>
        </View>

        {/* Right */}
        <View style={styles.rightCol}>
          <Badge label={t('business.petsActiveBadge')} tone="success" />
          <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
        </View>
      </View>
    </Card>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  banner: {
    overflow: 'hidden',
  },
  bannerContent: {
    padding: 20,
    position: 'relative',
    justifyContent: 'center',
    minHeight: 158,
  },
  bannerIllustration: {
    position: 'absolute',
    right: -12,
    bottom: -30,
    width: 200,
    height: 158,
    zIndex: 0,
  },
  bannerText: {
    zIndex: 1,
    alignSelf: 'flex-start',
  },
  statCard: {
    width: 150,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  statRow: {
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
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  petAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  infoCol: {
    flex: 1,
    gap: 5,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#ccc',
    marginHorizontal: 6,
  },
  rightCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingVertical: 4,
    gap: 8,
  },
});
