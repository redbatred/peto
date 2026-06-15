import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Clinic } from '@/types';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { AnimatedSearchBar } from '@/components/inputs/AnimatedSearchBar';
import { ClinicCard } from '@/components/cards/ClinicCard';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { useCurrentLocation } from '@/lib/maps/useCurrentLocation';
import { ClinicsMap } from '@/lib/maps/ClinicsMap';
import { useTheme } from '@/theme';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, CLINIC_SORTS, CLINIC_KIND_FILTERS, type ClinicSort } from './clinicFilter';
import type { ClinicKind } from '@/types';

/**
 * "Vets" tab: browse every clinic / store, search with a cute animated bar, and
 * sort. Reuses the shared clinic filter util + ClinicCard so behaviour matches
 * the booking flow. Customers can view results as a list or on a map.
 */
const SORT_LABEL_KEYS: Record<ClinicSort, string> = {
  rating: 'clinics.sortRating',
  reviews: 'clinics.sortReviews',
  name: 'clinics.sortName',
  distance: 'clinics.sortDistance',
};

type ViewMode = 'list' | 'map';

export const VetsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const dialog = useDialog();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClinicSort>('rating');
  const [nearMe, setNearMe] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [view, setView] = useState<ViewMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<ClinicKind | 'all'>('all');

  const { coords, request: requestLocation, loading: locating } = useCurrentLocation();
  const near = nearMe && coords ? coords : null;
  const { clinics, isLoading, isError, refetch } = useClinics(near);

  // When "Near me" is on, distance wins; otherwise honour the chosen sort.
  const effectiveSort: ClinicSort = nearMe ? 'distance' : sort;
  const results = useMemo(() => {
    const list = filterAndSortClinics(clinics, { query, sort: effectiveSort, requireDistance: nearMe, kind: kindFilter });
    return savedOnly ? list.filter((c) => c.isFavorite) : list;
  }, [clinics, query, effectiveSort, nearMe, kindFilter, savedOnly]);

  const mappable = useMemo(
    () => results.filter((c) => c.approxLat != null && c.approxLng != null),
    [results],
  );
  const selectedClinic = selectedId ? results.find((c) => c.id === selectedId) ?? null : null;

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

  // Capture the customer's location when they open the map, so it centres on them
  // and directions route from where they actually are.
  useEffect(() => {
    if (view === 'map' && !coords && !locating) void requestLocation();
  }, [view, coords, locating, requestLocation]);

  // Open the device maps app with a route to the clinic (approximate location;
  // the exact address stays gated). Origin defaults to the customer's position.
  const openDirections = (c: Clinic) => {
    if (c.approxLat == null || c.approxLng == null) return;
    const dest = `${c.approxLat},${c.approxLng}`;
    const url =
      Platform.OS === 'ios'
        ? `maps://?daddr=${dest}${coords ? `&saddr=${coords.latitude},${coords.longitude}` : ''}&dirflg=d`
        : `https://www.google.com/maps/dir/?api=1&destination=${dest}${coords ? `&origin=${coords.latitude},${coords.longitude}` : ''}&travelmode=driving`;
    Linking.openURL(url).catch(() => undefined);
  };

  const renderSegment = () => (
    <View style={[styles.segment, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      {(['list', 'map'] as ViewMode[]).map((m) => {
        const active = view === m;
        return (
          <Pressable
            key={m}
            onPress={() => setView(m)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segBtn, active && { backgroundColor: theme.colors.primary }]}
          >
            <Feather
              name={m === 'list' ? 'list' : 'map'}
              size={16}
              color={active ? theme.colors.textOnPrimary : theme.colors.textSecondary}
            />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <ScreenContainer padded={false}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="h1">{t('clinics.title')}</AppText>
            <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
              {t('clinics.subtitle')}
            </AppText>
          </View>
          {renderSegment()}
        </View>
        <AnimatedSearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={t('clinics.searchPlaceholder')}
          style={styles.search}
        />
        {/* Store-type filter (vets / groomers / pet shops / pet walkers). */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipsScroll}
        >
          {CLINIC_KIND_FILTERS.map((opt) => {
            const active = kindFilter === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setKindFilter(opt.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.chip,
                  { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border },
                ]}
              >
                <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                  {t(opt.labelKey)}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        {/* Sort + Near me. */}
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
          <Pressable
            onPress={() => setSavedOnly((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ selected: savedOnly }}
            style={[
              styles.chip,
              styles.nearChip,
              { backgroundColor: savedOnly ? theme.colors.primary : theme.colors.surface, borderColor: savedOnly ? theme.colors.primary : theme.colors.border },
            ]}
          >
            <Feather name="heart" size={13} color={savedOnly ? theme.colors.textOnPrimary : theme.colors.primary} />
            <AppText variant="caption" style={{ color: savedOnly ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
              {t('clinics.saved')}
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
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : view === 'list' ? (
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
              icon={<Feather name={savedOnly ? 'heart' : 'search'} size={28} color={theme.colors.primary} />}
              title={savedOnly ? t('clinics.noSavedTitle') : clinics.length === 0 ? t('clinics.noClinicsTitle') : t('clinics.noMatches')}
              description={savedOnly ? t('clinics.noSavedDescription') : clinics.length === 0 ? t('clinics.noClinicsDescription') : t('clinics.noMatchesDescription')}
            />
          }
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      ) : mappable.length === 0 ? (
        <EmptyState
          icon={<Feather name="map-pin" size={28} color={theme.colors.primary} />}
          title={t('clinics.mapEmptyTitle', 'No clinics to map')}
          description={t('clinics.mapEmptyDescription', 'None of these clinics have shared a location yet.')}
        />
      ) : (
        <View style={styles.mapArea}>
          <ClinicsMap
            clinics={mappable}
            userLocation={coords}
            selectedId={selectedId}
            mode={theme.mode}
            onSelect={setSelectedId}
          />
          {selectedClinic && (
            <View style={styles.mapCard}>
              <ClinicCard
                clinic={selectedClinic}
                onPress={() => openClinic(selectedClinic.id)}
                onViewProfile={() => openClinic(selectedClinic.id)}
              />
              {selectedClinic.approxLat != null && (
                <Pressable
                  onPress={() => openDirections(selectedClinic)}
                  accessibilityRole="button"
                  style={[styles.dirBtn, { backgroundColor: theme.colors.primary }]}
                >
                  <Feather name="navigation" size={15} color={theme.colors.textOnPrimary} />
                  <AppText variant="bodySm" style={{ color: theme.colors.textOnPrimary, fontWeight: '700' }}>
                    {t('clinics.directions', 'Directions')}
                  </AppText>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  segment: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 2, gap: 2 },
  segBtn: { width: 38, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  search: { marginTop: 6 },
  // horizontal scroller bleeds to full width; content padding keeps chips aligned
  chipsScroll: { flexGrow: 0, marginHorizontal: -20 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, alignItems: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  nearChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 12 },
  cardWrap: {},
  mapArea: { flex: 1, marginTop: 8 },
  mapCard: { position: 'absolute', left: 16, right: 16, bottom: 16, gap: 8 },
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 14,
  },
});
