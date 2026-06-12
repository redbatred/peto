import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { LocationPickerMap, type LocationPickerMapHandle } from '@/lib/maps/LocationPickerMap';
import { useCurrentLocation, type Coords } from '@/lib/maps/useCurrentLocation';
import { searchPlaces, reverseGeocode, type GeoPlace } from '@/lib/maps/geocoding';

export interface PickedLocation {
  latitude: number;
  longitude: number;
  addressLine?: string;
  city?: string;
}

interface Props {
  visible: boolean;
  initial?: { latitude: number; longitude: number } | null;
  onClose: () => void;
  onConfirm: (result: PickedLocation) => void;
}

/** Sensible default when there's no existing pin and location is unavailable. */
const FALLBACK: Coords = { latitude: 41.3275, longitude: 19.8187 }; // Tirana

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const LocationPickerSheet: React.FC<Props> = ({ visible, initial, onClose, onConfirm }) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const mode = theme.mode;

  const mapRef = useRef<LocationPickerMapHandle>(null);
  const { request: requestLocation, loading: locating } = useCurrentLocation();

  const [center, setCenter] = useState<Coords>(initial ?? FALLBACK);
  const [address, setAddress] = useState<GeoPlace | null>(null);
  const [resolving, setResolving] = useState(false);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoPlace[]>([]);
  const [searching, setSearching] = useState(false);

  // Pin lift animation: 0 = dropped (settled), 1 = lifted (panning).
  const lift = useSharedValue(0);
  const pinStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.value * 10 }, { scale: 1 + lift.value * 0.05 }],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - lift.value * 0.35 }],
    opacity: 0.35 - lift.value * 0.18,
  }));

  const reverseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reverseAbort = useRef<AbortController | null>(null);
  const searchAbort = useRef<AbortController | null>(null);

  // Reset to the latest initial value each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    const start = initial ?? FALLBACK;
    setCenter(start);
    setAddress(null);
    setQuery('');
    setResults([]);
    lift.value = 0;
  }, [visible, initial, lift]);

  const resolveAddress = useCallback((c: Coords) => {
    if (reverseTimer.current) clearTimeout(reverseTimer.current);
    reverseTimer.current = setTimeout(async () => {
      reverseAbort.current?.abort();
      const ctrl = new AbortController();
      reverseAbort.current = ctrl;
      setResolving(true);
      try {
        const place = await reverseGeocode(c.latitude, c.longitude, { signal: ctrl.signal });
        if (!ctrl.signal.aborted) setAddress(place);
      } catch {
        /* keep last known address */
      } finally {
        if (!ctrl.signal.aborted) setResolving(false);
      }
    }, 450);
  }, []);

  const handleCenterChange = useCallback(
    (c: Coords) => {
      setCenter(c);
      lift.value = withSpring(0, { damping: 12, stiffness: 220 });
      resolveAddress(c);
    },
    [lift, resolveAddress],
  );

  const handleInteractionStart = useCallback(() => {
    lift.value = withTiming(1, { duration: 120 });
  }, [lift]);

  // Debounced search-as-you-type.
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    searchTimer.current = setTimeout(async () => {
      searchAbort.current?.abort();
      const ctrl = new AbortController();
      searchAbort.current = ctrl;
      setSearching(true);
      try {
        const found = await searchPlaces(query, { signal: ctrl.signal, near: center });
        if (!ctrl.signal.aborted) setResults(found);
      } catch {
        if (!ctrl.signal.aborted) setResults([]);
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [query, center]);

  const pickResult = (place: GeoPlace) => {
    const c = { latitude: place.latitude, longitude: place.longitude };
    setCenter(c);
    setAddress(place);
    setResults([]);
    setQuery('');
    mapRef.current?.flyTo(c, 16); // swoop in to the chosen place
  };

  const locateMe = async () => {
    const c = await requestLocation();
    if (c) {
      setCenter(c);
      mapRef.current?.flyTo(c, 16); // zoom in on the user's location
      resolveAddress(c);
    }
  };

  const confirm = () => {
    onConfirm({
      latitude: center.latitude,
      longitude: center.longitude,
      addressLine: address?.addressLine,
      city: address?.city,
    });
    onClose();
  };

  const c = theme.colors;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.root, { backgroundColor: c.background }]}>
        <LocationPickerMap
          ref={mapRef}
          initial={initial ?? FALLBACK}
          mode={mode}
          onCenterChange={handleCenterChange}
          onInteractionStart={handleInteractionStart}
        />

        {/* Fixed center pin (the map moves underneath it). */}
        <View pointerEvents="none" style={styles.pinLayer}>
          <View style={styles.pinStack}>
            <Animated.View style={pinStyle}>
              <View style={[styles.pinHead, { backgroundColor: c.primary, borderColor: c.background }]}>
                <Feather name="home" size={15} color={c.textOnPrimary} />
              </View>
              <View style={[styles.pinTail, { borderTopColor: c.primary }]} />
            </Animated.View>
            <Animated.View style={[styles.pinShadow, shadowStyle]} />
          </View>
        </View>

        {/* Search bar + autocomplete. */}
        <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
          <View style={styles.searchRow}>
            <Pressable
              onPress={onClose}
              style={[styles.circleBtn, { backgroundColor: c.card, borderColor: c.border }]}
              hitSlop={8}
            >
              <Feather name="x" size={20} color={c.textPrimary} />
            </Pressable>
            <View style={[styles.searchBox, { backgroundColor: c.card, borderColor: c.border }]}>
              <Feather name="search" size={18} color={c.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('maps.searchPlaceholder', 'Search for an address')}
                placeholderTextColor={c.textTertiary}
                style={[styles.searchInput, { color: c.textPrimary }]}
                returnKeyType="search"
              />
              {searching && <ActivityIndicator size="small" color={c.primary} />}
            </View>
          </View>

          {results.length > 0 && (
            <Animated.View
              entering={FadeInDown.duration(160)}
              style={[styles.results, { backgroundColor: c.card, borderColor: c.border }]}
            >
              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 240 }}>
                {results.map((r, i) => (
                  <Pressable
                    key={`${r.latitude},${r.longitude},${i}`}
                    onPress={() => pickResult(r)}
                    style={({ pressed }) => [
                      styles.resultRow,
                      { borderBottomColor: c.border, opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Feather name="map-pin" size={16} color={c.primary} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <AppText variant="bodySm" numberOfLines={1} style={{ fontWeight: '600' }}>
                        {r.addressLine || r.label}
                      </AppText>
                      {!!r.city && (
                        <AppText variant="caption" style={{ color: c.textSecondary }} numberOfLines={1}>
                          {r.city}
                        </AppText>
                      )}
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </Animated.View>
          )}
        </View>

        {/* Locate-me FAB. */}
        <AnimatedPressable
          entering={FadeIn.duration(200)}
          onPress={locateMe}
          style={[
            styles.fab,
            { backgroundColor: c.card, borderColor: c.border, bottom: insets.bottom + 184 },
          ]}
        >
          {locating ? (
            <ActivityIndicator size="small" color={c.primary} />
          ) : (
            <Feather name="navigation" size={20} color={c.primary} />
          )}
        </AnimatedPressable>

        {/* Bottom confirm card. */}
        <Animated.View
          entering={FadeInDown.duration(220)}
          style={[
            styles.bottom,
            { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={styles.addrRow}>
            <View style={[styles.addrIcon, { backgroundColor: c.primarySoft }]}>
              <Feather name="map-pin" size={18} color={c.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="caption" style={{ color: c.textSecondary }}>
                {t('maps.selectedLocation', 'Selected location')}
              </AppText>
              <AppText variant="body" style={{ fontWeight: '700' }} numberOfLines={1}>
                {resolving
                  ? t('maps.findingAddress', 'Finding address…')
                  : address?.addressLine || t('maps.droppedPin', 'Dropped pin')}
              </AppText>
              {!!address?.city && (
                <AppText variant="bodySm" style={{ color: c.textSecondary }} numberOfLines={1}>
                  {address.city}
                </AppText>
              )}
            </View>
          </View>
          <Pressable
            onPress={confirm}
            style={({ pressed }) => [
              styles.confirmBtn,
              { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Feather name="check" size={18} color={c.textOnPrimary} />
            <AppText variant="body" style={{ color: c.textOnPrimary, fontWeight: '700' }}>
              {t('maps.useThisLocation', 'Use this location')}
            </AppText>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  pinLayer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  pinStack: { alignItems: 'center', justifyContent: 'center', marginBottom: 34 },
  pinHead: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinTail: {
    alignSelf: 'center',
    marginTop: -2,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  pinShadow: {
    width: 16,
    height: 5,
    borderRadius: 4,
    backgroundColor: '#000',
    marginTop: 3,
  },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 14 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  circleBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  results: { marginTop: 8, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  resultRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fab: {
    position: 'absolute',
    right: 16,
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
  },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addrIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 16,
  },
});
