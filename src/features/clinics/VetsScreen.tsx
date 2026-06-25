import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter, useLocalSearchParams, type Href } from 'expo-router';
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
import type { MapBounds } from '@/lib/maps/types';
import { MapListSheet, type MapListSheetHandle, type SheetDetent } from './components/MapListSheet';
import { ClinicFiltersSheet } from './components/ClinicFiltersSheet';
import { SearchSuggestions } from './components/SearchSuggestions';
import type { GeoPlace } from '@/lib/maps/geocoding';
import type { Clinic, ClinicKind, ListingType } from '@/types';
import { useTheme } from '@/theme';
import { useClinics } from './hooks/useClinics';
import { filterAndSortClinics, CLINIC_KIND_FILTERS, type ClinicSort } from './clinicFilter';
import { MarketplaceFeed } from '@/features/storefront/MarketplaceFeed';

// Product-category pills for browsing the marketplace (food first, per the
// catalog-forward design). Tapping a product opens its store.
const PRODUCT_PILLS: { type: ListingType; labelKey: string }[] = [
  { type: 'food', labelKey: 'storefront.catFood' },
  { type: 'item', labelKey: 'storefront.catEssentials' },
  { type: 'pet',  labelKey: 'storefront.catPets' },
];

const PEEK_HEIGHT = 132;

/** Whether a clinic's approximate location falls inside the visible map box. */
function inBounds(c: Clinic, b: MapBounds): boolean {
  if (c.approxLat == null || c.approxLng == null) return false;
  return (
    c.approxLat >= b.south &&
    c.approxLat <= b.north &&
    c.approxLng >= b.west &&
    c.approxLng <= b.east
  );
}

/**
 * "Vets" tab: a map-first discovery experience. The map fills the screen and the
 * results live in a draggable sheet (peek / half / full) over it — the
 * Google/Apple Maps pattern. The list shows only businesses inside the currently
 * visible map area (it re-filters live as you pan/zoom). "Near me" centres the
 * map on the user and is the default.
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
  // When set, the screen browses marketplace products of this type instead of clinics.
  const [productType, setProductType] = useState<ListingType | null>(null);
  // Home quick-actions can deep-link straight into a product category (e.g. Food).
  const { productType: ptParam } = useLocalSearchParams<{ productType?: string }>();
  useEffect(() => {
    if (ptParam === 'food' || ptParam === 'item' || ptParam === 'pet') setProductType(ptParam);
  }, [ptParam]);

  const [near, setNear] = useState<Coords | null>(null); // user centre, for distance + sort
  const [bounds, setBounds] = useState<MapBounds | null>(null); // currently visible map box
  const [detent, setDetent] = useState<SheetDetent>('full'); // default to the list
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const { coords, request: requestLocation, loading: locating } = useCurrentLocation();
  const mapRef = useRef<ClinicsMapHandle>(null);
  const sheetRef = useRef<MapListSheetHandle>(null);

  const { clinics, isLoading, isError, refetch } = useClinics(near);

  // Near Me is the default: centre on the user as soon as we get a fix.
  // Near Me is opt-in: it only turns on when the user taps the chip (no
  // auto-enable on mount, so the list isn't location-filtered by default).

  // When a centre is set, distance wins; otherwise honour the chosen sort.
  const effectiveSort: ClinicSort = near ? 'distance' : sort;

  // The full filtered set drives the map pins (so panning reveals neighbours).
  const baseList = useMemo(() => {
    const list = filterAndSortClinics(clinics, {
      query,
      sort: effectiveSort,
      requireDistance: !!near,
      kind: kindFilter,
    });
    return savedOnly ? list.filter((c) => c.isFavorite) : list;
  }, [clinics, query, effectiveSort, near, kindFilter, savedOnly]);

  // The LIST shows only businesses inside the visible map box while the map is
  // open (peek / half). In full list mode the map is hidden, so the viewport
  // filter doesn't apply — results then follow the filters only.
  const listMode = detent === 'full';
  const results = useMemo(
    () => (bounds && !listMode ? baseList.filter((c) => inBounds(c, bounds)) : baseList),
    [baseList, bounds, listMode],
  );

  const mappable = useMemo(
    () => baseList.filter((c) => c.approxLat != null && c.approxLng != null),
    [baseList],
  );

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
      mapRef.current?.flyTo(c, 14); // recenters the map → bounds update → list follows
    } else {
      void dialog.alert({
        title: t('clinics.locationDeniedTitle', 'Location needed'),
        message: t('clinics.locationDeniedMessage', 'Enable location access to sort clinics by distance.'),
        tone: 'danger',
      });
    }
  };

  // Single Map/List toggle: collapse to the map, or expand the list.
  const toggleView = () => sheetRef.current?.snapTo(detent === 'peek' ? 'full' : 'peek');
  const showingMap = detent === 'peek';

  // Badge count for narrowing filters applied beyond defaults (Near Me is a mode,
  // not counted; default sort is "rating").
  const activeFilterCount = (savedOnly ? 1 : 0) + (!near && sort !== 'rating' ? 1 : 0);

  const resetFilters = () => {
    setSavedOnly(false);
    setSort('rating');
    if (coords) { setNear(coords); mapRef.current?.flyTo(coords, 14); }
  };

  // ── Search (places + Peto businesses) ───────────────────────────────────────
  const exitSearch = () => {
    setSearching(false);
    setQuery('');
    Keyboard.dismiss();
  };
  const onPickPlace = (p: GeoPlace) => {
    // Fly the map (it's mounted behind the search overlay) to the chosen place
    // and drop an animated pin on it; the viewport filter then lists nearby
    // businesses.
    mapRef.current?.dropPin({ latitude: p.latitude, longitude: p.longitude }, p.label);
    exitSearch();
  };
  const onPickClinic = (c: Clinic) => {
    exitSearch();
    openClinic(c.id);
  };
  const onPickProduct = (id: string) => {
    exitSearch();
    router.push(`/product/${id}` as unknown as Href);
  };

  return (
    <ScreenContainer padded={false}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <AppText variant="h1">{t('clinics.title')}</AppText>
          </View>
          {!productType ? (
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
          ) : null}
        </View>

        {/* Search + a filter icon to its right (Cancel while searching). */}
        <View style={styles.searchRow}>
          <AnimatedSearchBar
            value={query}
            onChangeText={setQuery}
            placeholder={productType ? t('storefront.searchProducts') : t('clinics.searchPlaceholder')}
            // In product mode the same bar filters the feed inline (no overlay).
            onFocus={() => { if (!productType) setSearching(true); }}
            style={{ flex: 1 }}
          />
          {searching ? (
            <Pressable onPress={exitSearch} accessibilityRole="button" hitSlop={6} style={styles.cancelBtn}>
              <AppText variant="body" color="brand" style={{ fontWeight: '700' }}>{t('common.cancel')}</AppText>
            </Pressable>
          ) : productType ? null : (
            <Pressable
              onPress={() => setFiltersOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('clinics.filters')}
              style={[styles.iconBtn, { backgroundColor: theme.colors.surface, borderColor: activeFilterCount > 0 ? theme.colors.primary : theme.colors.border }]}
            >
              <Feather name="sliders" size={20} color={theme.colors.primary} />
              {activeFilterCount > 0 ? (
                <View style={[styles.iconBadge, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
                  <AppText style={{ color: theme.colors.textOnPrimary, fontSize: 10, fontWeight: '700' }}>
                    {activeFilterCount}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          )}
        </View>

        {/* Near me + the primary category chips (sort/saved live in the sheet). */}
        {!searching ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.kindChips}
          >
            {/* Order: Near me, All, then the product pills (Food/Pet essentials/Pets)
                right after All, then the remaining clinic kinds. The bar is always
                visible so it never feels like a different screen; clinic pills show
                inactive while a product type is selected. */}
            {(() => {
              const nearActive = !productType && !!near;
              const renderKind = (opt: (typeof CLINIC_KIND_FILTERS)[number]) => {
                const active = !productType && kindFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => { setProductType(null); setKindFilter(opt.value); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border }]}
                  >
                    <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                      {t(opt.labelKey)}
                    </AppText>
                  </Pressable>
                );
              };
              const renderProduct = (p: (typeof PRODUCT_PILLS)[number]) => {
                const active = productType === p.type;
                return (
                  <Pressable
                    key={p.type}
                    onPress={() => setProductType(active ? null : p.type)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, { backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.border }]}
                  >
                    <AppText variant="caption" style={{ color: active ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                      {t(p.labelKey)}
                    </AppText>
                  </Pressable>
                );
              };
              return (
                <>
                  <Pressable
                    onPress={() => { setProductType(null); toggleNearMe(); }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: nearActive }}
                    style={[styles.chip, styles.nearChip, { backgroundColor: nearActive ? theme.colors.primary : theme.colors.surface, borderColor: nearActive ? theme.colors.primary : theme.colors.border }]}
                  >
                    {locating ? (
                      <ActivityIndicator size="small" color={nearActive ? theme.colors.textOnPrimary : theme.colors.primary} />
                    ) : (
                      <Feather name="navigation" size={13} color={nearActive ? theme.colors.textOnPrimary : theme.colors.primary} />
                    )}
                    <AppText variant="caption" style={{ color: nearActive ? theme.colors.textOnPrimary : theme.colors.textSecondary, fontWeight: '600' }}>
                      {t('clinics.nearMe', 'Near me')}
                    </AppText>
                  </Pressable>
                  {CLINIC_KIND_FILTERS.filter((o) => o.value === 'all').map(renderKind)}
                  {PRODUCT_PILLS.map(renderProduct)}
                  {CLINIC_KIND_FILTERS.filter((o) => o.value !== 'all').map(renderKind)}
                </>
              );
            })()}
          </ScrollView>
        ) : null}
      </View>

      {/* Map stays mounted (so the imperative flyTo works); search overlays it. */}
      <View style={styles.body}>
        {isError ? (
          <ErrorState onRetry={refetch} />
        ) : productType ? (
          <MarketplaceFeed type={productType} searchOverride={query} />
        ) : (
          <>
            <ClinicsMap
              ref={mapRef}
              clinics={mappable}
              userLocation={coords}
              selectedId={selectedId}
              mode={theme.mode}
              onSelect={onPinSelect}
              onRegionChange={(r) => setBounds(r.bounds)}
              bottomInset={PEEK_HEIGHT}
            />

            <MapListSheet
              ref={sheetRef}
              peekHeight={PEEK_HEIGHT}
              initialDetent="full"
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
                      icon={
                        <Feather
                          name={savedOnly ? 'heart' : !!bounds && baseList.length > 0 ? 'map-pin' : 'search'}
                          size={28}
                          color={theme.colors.primary}
                        />
                      }
                      title={
                        savedOnly
                          ? t('clinics.noSavedTitle')
                          : clinics.length === 0
                            ? t('clinics.noClinicsTitle')
                            : baseList.length > 0
                              ? t('clinics.noInArea')
                              : t('clinics.noMatches')
                      }
                      description={
                        savedOnly
                          ? t('clinics.noSavedDescription')
                          : clinics.length === 0
                            ? t('clinics.noClinicsDescription')
                            : baseList.length > 0
                              ? t('clinics.noInAreaDesc')
                              : t('clinics.noMatchesDescription')
                      }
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

        {searching ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.background }]}>
            <SearchSuggestions
              query={query}
              clinics={clinics}
              near={coords}
              onPickPlace={onPickPlace}
              onPickClinic={onPickClinic}
              onPickProduct={(l) => onPickProduct(l.id)}
            />
          </View>
        ) : null}
      </View>

      {filtersOpen ? (
        <ClinicFiltersSheet
          sort={sort}
          nearMe={!!near}
          savedOnly={savedOnly}
          onSelectSort={(s) => { setSort(s); setNear(null); }}
          onToggleSaved={() => setSavedOnly((v) => !v)}
          onReset={resetFilters}
          onClose={() => setFiltersOpen(false)}
        />
      ) : null}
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
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: { paddingHorizontal: 6, height: 50, justifyContent: 'center' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nearChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kindChips: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingRight: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  body: { flex: 1, marginTop: 10 },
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
