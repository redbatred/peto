import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { ErrorState } from '@/components/feedback/ErrorState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { useCurrentLocation, type Coords } from '@/lib/maps/useCurrentLocation';
import { ClinicsMap, type ClinicsMapHandle } from '@/lib/maps/ClinicsMap';
import { MapListSheet, type MapListSheetHandle, type SheetDetent } from './components/MapListSheet';
import { useTheme } from '@/theme';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, CLINIC_SORTS, CLINIC_KIND_FILTERS, type ClinicSort } from './clinicFilter';
import type { ClinicKind } from '@/types';

const SORT_LABEL_KEYS: Record<ClinicSort, string> = {
  rating: 'clinics.sortRating',
  reviews: 'clinics.sortReviews',
  name: 'clinics.sortName',
  distance: 'clinics.sortDistance',
};

const PEEK_HEIGHT = 132;
const SEARCH_AREA_THRESHOLD_M = 800; // how far you must pan before "Search this area" appears

/** Great-circle metres between two points (for the pan threshold). */
function metersBetween(a: Coords, b: Coords): number {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const la1 = (a.latitude * Math.PI) / 180;
  const la2 = (b.latitude * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * "Vets" tab: a map-first discovery experience. The map fills the screen and the
 * results live in a draggable sheet (peek / half / full) over it — the
 * Google/Apple Maps pattern. "Near me" is the default; panning the map surfaces a
 * "Search this area" pill that re-queries clinics around the new centre.
 */
export const VetsScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const dialog = useDialog();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClinicSort>('rating');
  const [savedOnly, setSavedOnly] = useState(false);
  const [kindFilter, setKindFilter] = useState<ClinicKind | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [near, setNear] = useState<Coords | null>(null); // active query centre (null = browse all)
  const [mapCenter, setMapCenter] = useState<Coords | null>(null); // latest visible map centre
  const [detent, setDetent] = useState<SheetDetent>('peek');

  const { coords, request: requestLocation, loading: locating } = useCurrentLocation();
  const mapRef = useRef<ClinicsMapHandle>(null);
  const sheetRef = useRef<MapListSheetHandle>(null);

  const { clinics, isLoading, isError, refetch } = useClinics(near);

  // Near Me is the default: centre on the user as soon as we get a fix.
  const bootstrapped = useRef(false);
  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    void (async () => {
      const c = await requestLocation();
      if (c) { setNear(c); setMapCenter(c); }
    })();
  }, [requestLocation]);

  // When a centre is set, distance wins; otherwise honour the chosen sort.
  const effectiveSort: ClinicSort = near ? 'distance' : sort;
  const results = useMemo(() => {
    const list = filterAndSortClinics(clinics, {
      query,
      sort: effectiveSort,
      requireDistance: !!near,
      kind: kindFilter,
    });
    return savedOnly ? list.filter((c) => c.isFavorite) : list;
  }, [clinics, query, effectiveSort, near, kindFilter, savedOnly]);

  const mappable = useMemo(
    () => results.filter((c) => c.approxLat != null && c.approxLng != null),
    [results],
  );

  // The pill appears once the map has been panned away from the active centre.
  const showSearchArea =
    !!near && !!mapCenter && !isLoading && metersBetween(mapCenter, near) > SEARCH_AREA_THRESHOLD_M;

  const openClinic = (id: string) =>
    router.push({ pathname: '/clinic/[id]', params: { id } } as unknown as Href);

  const onPinSelect = (id: string | null) => {
    setSelectedId(id);
    if (id) sheetRef.current?.snapTo('half'); // reveal the list when a pin is tapped
  };

  const toggleNearMe = async () => {
    if (near) { setNear(null); return; }
    const c = coords ?? (await requestLocation());
    if (c) {
      setNear(c);
      setMapCenter(c);
      mapRef.current?.flyTo(c, 14);
    } else {
      void dialog.alert({
        title: t('clinics.locationDeniedTitle', 'Location needed'),
        message: t('clinics.locationDeniedMessage', 'Enable location access to sort clinics by distance.'),
        tone: 'danger',
      });
    }
  };

  const searchThisArea = () => { if (mapCenter) setNear(mapCenter); };

  // Single Map/List toggle: collapse to the map, or expand the list.
  const toggleView = () => sheetRef.current?.snapTo(detent === 'peek' ? 'full' : 'peek');
  const showingMap = detent === 'peek';

  return (
    <ScreenContainer padded={false}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="h1">{t('clinics.title')}</AppText>
          </View>
          <Pressable
            onPress={toggleView}
            accessibilityRole="button"
            accessibilityLabel={showingMap ? t('clinics.viewList') : t('clinics.viewMap')}
            style={[styles.toggleBtn, { backgroundColor: theme.colors.primary }]}
          >
            <Feather
              name={showingMap ? 'list' : 'map'}
              size={15}
              color={theme.colors.textOnPrimary}
            />
            <AppText variant="caption" style={{ color: theme.colors.textOnPrimary, fontWeight: '700' }}>
              {showingMap ? t('clinics.viewList') : t('clinics.viewMap')}
            </AppText>
          </Pressable>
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

        {/* Near me + Saved + Sort. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipsScroll}
        >
          <Pressable
            onPress={toggleNearMe}
            accessibilityRole="button"
            accessibilityState={{ selected: !!near }}
            style={[
              styles.chip,
              styles.nearChip,
              { backgroundColor: near ? theme.colors.primary : theme.colors.surface, borderColor: near ? theme.colors.primary : theme.colors.border },
            ]}
          >
            {locating ? (
              <ActivityIndicator size="small" color={near ? theme.colors.textOnPrimary : theme.colors.primary} />
            ) : (
              <Feather name="navigation" size={13} color={near ? theme.colors.textOnPrimary : theme.colors.primary} />
            )}
            <AppText variant="caption" style={{ color: near ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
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
            const active = !near && opt.value === sort;
            return (
              <Pressable
                key={opt.value}
                onPress={() => { setSort(opt.value); setNear(null); }}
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

      {/* Map-first body: map fills behind a draggable results sheet. */}
      <View style={styles.body}>
        {isError ? (
          <ErrorState onRetry={refetch} />
        ) : (
          <>
            <ClinicsMap
              ref={mapRef}
              clinics={mappable}
              userLocation={coords}
              selectedId={selectedId}
              mode={theme.mode}
              onSelect={onPinSelect}
              onRegionChange={setMapCenter}
              bottomInset={PEEK_HEIGHT}
            />

            {showSearchArea ? (
              <View style={styles.searchAreaWrap} pointerEvents="box-none">
                <Pressable
                  onPress={searchThisArea}
                  accessibilityRole="button"
                  style={[styles.searchAreaPill, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
                >
                  <Feather name="refresh-cw" size={14} color={theme.colors.primary} />
                  <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '700' }}>
                    {t('clinics.searchThisArea')}
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            <MapListSheet
              ref={sheetRef}
              peekHeight={PEEK_HEIGHT}
              onDetentChange={setDetent}
              header={
                <View style={styles.sheetHeader}>
                  <AppText variant="h4">{t('clinics.placesFound', { count: results.length })}</AppText>
                  {near ? (
                    <View style={styles.sheetHeaderTag}>
                      <Feather name="navigation" size={11} color={theme.colors.primary} />
                      <AppText variant="caption" color="brand" style={{ fontWeight: '600' }}>
                        {t('clinics.nearMe', 'Near me')}
                      </AppText>
                    </View>
                  ) : null}
                </View>
              }
            >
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
                      icon={<Feather name={savedOnly ? 'heart' : 'search'} size={28} color={theme.colors.primary} />}
                      title={savedOnly ? t('clinics.noSavedTitle') : clinics.length === 0 ? t('clinics.noClinicsTitle') : t('clinics.noMatches')}
                      description={savedOnly ? t('clinics.noSavedDescription') : clinics.length === 0 ? t('clinics.noClinicsDescription') : t('clinics.noMatchesDescription')}
                    />
                  }
                  contentContainerStyle={styles.listContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                />
              )}
            </MapListSheet>
          </>
        )}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 8, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 999,
  },
  search: { marginTop: 2 },
  chipsScroll: { flexGrow: 0, marginHorizontal: -20 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, alignItems: 'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  nearChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  body: { flex: 1, marginTop: 10 },
  searchAreaWrap: { position: 'absolute', top: 12, left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  searchAreaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  sheetHeaderTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardWrap: {},
  listContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 140, gap: 12 },
});
