import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, View } from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { BowlFoodIcon, PackageIcon, PawPrintIcon, type IconProps } from 'phosphor-react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { formatMoney } from '@/utils/money';
import { searchPlaces, type GeoPlace } from '@/lib/maps/geocoding';
import { useProductSearch } from '@/features/storefront/hooks';
import type { Coords } from '@/lib/maps/useCurrentLocation';
import type { Clinic, MarketplaceListing, ListingType } from '@/types';

const TYPE_ICON: Record<ListingType, React.FC<IconProps>> = { food: BowlFoodIcon, item: PackageIcon, pet: PawPrintIcon };

interface SearchSuggestionsProps {
  query: string;
  /** All loaded clinics, to match Peto businesses by name/city/address. */
  clinics: Clinic[];
  /** Bias place results toward the user (optional). */
  near?: Coords | null;
  /** A place (city / street / POI from Photon) was chosen → fly the map there. */
  onPickPlace: (place: GeoPlace) => void;
  /** A Peto business was chosen → open it. */
  onPickClinic: (clinic: Clinic) => void;
  /** A product (food / item / pet) was chosen → open it. */
  onPickProduct?: (listing: MarketplaceListing) => void;
}

type Row =
  | { type: 'header'; key: string; label: string }
  | { type: 'clinic'; key: string; clinic: Clinic }
  | { type: 'product'; key: string; product: MarketplaceListing }
  | { type: 'place'; key: string; place: GeoPlace };

/**
 * Search overlay: as you type it suggests Peto businesses (matched locally) plus
 * places, cities and POIs (restaurants, bars, shops, vets…) from Photon. Picking
 * a place flies the map there; picking a business opens it.
 */
export const SearchSuggestions: React.FC<SearchSuggestionsProps> = ({
  query,
  clinics,
  near,
  onPickPlace,
  onPickClinic,
  onPickProduct,
}) => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const [places, setPlaces] = useState<GeoPlace[]>([]);
  const [loading, setLoading] = useState(false);

  const q = query.trim();
  // Debounce the product query the same way places are, to avoid a request per keystroke.
  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(q), 320);
    return () => clearTimeout(id);
  }, [q]);
  const { data: products = [] } = useProductSearch(debouncedQ);

  const clinicMatches = useMemo(() => {
    if (q.length < 2) return [];
    const lc = q.toLowerCase();
    return clinics
      .filter((c) => `${c.name} ${c.city ?? ''} ${c.addressLine ?? ''}`.toLowerCase().includes(lc))
      .slice(0, 4);
  }, [clinics, q]);

  // Debounced Photon autocomplete (cancels in-flight requests as you keep typing).
  useEffect(() => {
    if (q.length < 2) { setPlaces([]); setLoading(false); return; }
    setLoading(true);
    const ctrl = new AbortController();
    const id = setTimeout(() => {
      searchPlaces(q, { lang: i18n.language?.slice(0, 2), signal: ctrl.signal, near: near ?? undefined })
        .then(setPlaces)
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 320);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [q, near, i18n.language]);

  if (q.length < 2) {
    return (
      <View style={styles.hint}>
        <Feather name="search" size={26} color={theme.colors.textTertiary} />
        <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 10 }}>
          {t('clinics.searchHint')}
        </AppText>
      </View>
    );
  }

  const rows: Row[] = [];
  if (products.length) {
    rows.push({ type: 'header', key: 'h-products', label: t('clinics.products') });
    products.slice(0, 6).forEach((p) => rows.push({ type: 'product', key: `pr-${p.id}`, product: p }));
  }
  if (clinicMatches.length) {
    rows.push({ type: 'header', key: 'h-peto', label: t('clinics.onPeto') });
    clinicMatches.forEach((c) => rows.push({ type: 'clinic', key: `c-${c.id}`, clinic: c }));
  }
  if (places.length) {
    rows.push({ type: 'header', key: 'h-places', label: t('clinics.places') });
    places.forEach((p, i) => rows.push({ type: 'place', key: `p-${i}-${p.latitude}-${p.longitude}`, place: p }));
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        loading ? <ActivityIndicator color={theme.colors.primary} style={{ marginVertical: 14 }} /> : null
      }
      ListEmptyComponent={
        !loading ? (
          <View style={styles.hint}>
            <AppText variant="bodySm" color="secondary">{t('clinics.noMatches')}</AppText>
          </View>
        ) : null
      }
      renderItem={({ item }) => {
        if (item.type === 'header') {
          return (
            <AppText variant="label" color="secondary" style={styles.section}>
              {item.label}
            </AppText>
          );
        }
        if (item.type === 'clinic') {
          const c = item.clinic;
          return (
            <Pressable
              onPress={() => onPickClinic(c)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.colors.surface }]}
            >
              <View style={[styles.icon, { backgroundColor: theme.colors.primarySoft }]}>
                <FontAwesome5
                  name={c.kind === 'grooming' ? 'cut' : c.kind === 'vet' ? 'stethoscope' : 'paw'}
                  size={13}
                  color={theme.colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="body" numberOfLines={1}>{c.name}</AppText>
                <AppText variant="caption" color="secondary" numberOfLines={1}>
                  {c.city || c.addressLine || ''}
                </AppText>
              </View>
            </Pressable>
          );
        }
        if (item.type === 'product') {
          const l = item.product;
          const thumb = l.media?.[0]?.url;
          const PIcon = TYPE_ICON[l.type];
          return (
            <Pressable
              onPress={() => onPickProduct?.(l)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.colors.surface }]}
            >
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.productThumb} />
              ) : (
                <View style={styles.productThumb}><PIcon size={20} color={theme.colors.textTertiary} weight="duotone" /></View>
              )}
              <View style={{ flex: 1 }}>
                <AppText variant="body" numberOfLines={1}>{l.name}</AppText>
                <AppText variant="caption" color="secondary" numberOfLines={1}>
                  {[l.clinic?.name, formatMoney(l.priceCents, l.currency)].filter(Boolean).join(' · ')}
                </AppText>
              </View>
              <Feather name="chevron-right" size={18} color={theme.colors.textTertiary} />
            </Pressable>
          );
        }
        const p = item.place;
        return (
          <Pressable
            onPress={() => onPickPlace(p)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.colors.surface }]}
          >
            <View style={[styles.icon, { backgroundColor: theme.colors.surface }]}>
              <Feather name="map-pin" size={14} color={theme.colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="body" numberOfLines={1}>{p.label}</AppText>
              {p.city && p.city !== p.label ? (
                <AppText variant="caption" color="secondary" numberOfLines={1}>{p.city}</AppText>
              ) : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
};

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingHorizontal: 20 },
  hint: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  section: { marginTop: 12, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderRadius: 10 },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  productThumb: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
