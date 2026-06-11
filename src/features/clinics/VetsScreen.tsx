import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { AnimatedSearchBar } from '@/components/inputs/AnimatedSearchBar';
import { ClinicCard } from '@/components/cards/ClinicCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { useCurrentLocation } from '@/lib/maps/useCurrentLocation';
import { useTheme } from '@/theme';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, CLINIC_SORTS, type ClinicSort } from './clinicFilter';

/**
 * "Vets" tab: browse every clinic / store, search with a cute animated bar, and
 * sort. Reuses the shared clinic filter util + ClinicCard so behaviour matches
 * the booking flow. Tapping a clinic opens its profile.
 */
const SORT_LABEL_KEYS: Record<ClinicSort, string> = {
  rating: 'clinics.sortRating',
  reviews: 'clinics.sortReviews',
  name: 'clinics.sortName',
  distance: 'clinics.sortDistance',
};

export const VetsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const dialog = useDialog();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClinicSort>('rating');
  const [nearMe, setNearMe] = useState(false);

  const { coords, request: requestLocation, loading: locating } = useCurrentLocation();
  const near = nearMe && coords ? coords : null;
  const { clinics, isLoading } = useClinics(near);

  // When "Near me" is on, distance wins; otherwise honour the chosen sort.
  const effectiveSort: ClinicSort = nearMe ? 'distance' : sort;
  const results = useMemo(
    () => filterAndSortClinics(clinics, { query, sort: effectiveSort }),
    [clinics, query, effectiveSort],
  );

  const toggleNearMe = async () => {
    if (nearMe) { setNearMe(false); return; }
    const c = coords ?? (await requestLocation());
    if (c) {
      setNearMe(true);
    } else {
      void dialog.alert({
        title: t('clinics.locationDeniedTitle', 'Location needed'),
        message: t('clinics.locationDeniedMessage', 'Enable location access to sort clinics by distance.'),
        tone: 'danger',
      });
    }
  };

  const openClinic = (id: string) =>
    router.push({ pathname: '/clinic/[id]', params: { id } } as unknown as Href);

  return (
    <ScreenContainer padded={false}>
      <View style={styles.header}>
        <AppText variant="h1">{t('clinics.title')}</AppText>
        <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
          {t('clinics.subtitle')}
        </AppText>
        <AnimatedSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={t('clinics.searchPlaceholder')}
          style={styles.search}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipsScroll}
        >
          <Pressable
            onPress={toggleNearMe}
            accessibilityRole="button"
            accessibilityState={{ selected: nearMe }}
            style={[
              styles.chip,
              styles.nearChip,
              { backgroundColor: nearMe ? theme.colors.primary : theme.colors.surface, borderColor: nearMe ? theme.colors.primary : theme.colors.border },
            ]}
          >
            {locating ? (
              <ActivityIndicator size="small" color={nearMe ? theme.colors.textOnPrimary : theme.colors.primary} />
            ) : (
              <Feather name="navigation" size={13} color={nearMe ? theme.colors.textOnPrimary : theme.colors.primary} />
            )}
            <AppText variant="caption" style={{ color: nearMe ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
              {t('clinics.nearMe', 'Near me')}
            </AppText>
          </Pressable>
          {CLINIC_SORTS.map((opt) => {
            const active = !nearMe && opt.value === sort;
            return (
              <Pressable
                key={opt.value}
                onPress={() => { setSort(opt.value); setNearMe(false); }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border },
                ]}
              >
                <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                  {t(SORT_LABEL_KEYS[opt.value])}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <View style={styles.cardWrap}>
              <ClinicCard clinic={item} onPress={() => openClinic(item.id)} onViewProfile={() => openClinic(item.id)} />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Feather name="search" size={28} color={theme.colors.primary} />}
              title={clinics.length === 0 ? t('clinics.noClinicsTitle') : t('clinics.noMatches')}
              description={clinics.length === 0 ? t('clinics.noClinicsDescription') : t('clinics.noMatchesDescription')}
            />
          }
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  search: { marginTop: 6 },
  // horizontal scroller bleeds to full width; content padding keeps chips aligned
  chipsScroll: { flexGrow: 0, marginHorizontal: -20 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, alignItems: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  nearChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 12 },
  cardWrap: {},
});
