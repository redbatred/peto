import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { FontAwesome5, MaterialIcons } from '@expo/vector-icons';
import {
  Map,
  Camera,
  UserLocation,
  ViewAnnotation,
  type CameraRef,
  type MapProps,
} from '@maplibre/maplibre-react-native';
import { loadMapStyle, mapStyleUrl } from './mapStyle';
import { useCurrentLocation, type Coords } from './useCurrentLocation';
import type { MapRegion } from './types';
import { useTheme } from '@/theme';
import type { Clinic } from '@/types';

const FALLBACK: Coords = { latitude: 41.3275, longitude: 19.8187 }; // Tirana

/** A FontAwesome5 icon per clinic kind so vets / groomers read at a glance. */
function kindIcon(kind?: string): React.ComponentProps<typeof FontAwesome5>['name'] {
  if (kind === 'grooming') return 'cut';
  if (kind === 'vet') return 'stethoscope';
  return 'paw'; // 'both' or unknown
}

interface Props {
  clinics: Clinic[];
  userLocation?: Coords | null;
  selectedId?: string | null;
  mode: 'light' | 'dark';
  onSelect: (id: string | null) => void;
  /** Fires the visible region (centre + bounds) after a pan/zoom settles. */
  onRegionChange?: (region: MapRegion) => void;
  /** Lifts the floating "locate" button so it clears an overlay (e.g. a peeking sheet). */
  bottomInset?: number;
}

export interface ClinicsMapHandle {
  flyTo: (center: Coords, zoom?: number) => void;
}

/**
 * Discovery map: plots clinics as cute paw pins (the selected one pops in the
 * accent colour). Uses approximate coords (the exact address stays gated). Has a
 * built-in locate button that flies to the user's position, reports its visible
 * region (for "search this area"), and exposes an imperative `flyTo`.
 */
export const ClinicsMap = forwardRef<ClinicsMapHandle, Props>(function ClinicsMap(
  { clinics, userLocation, selectedId, mode, onSelect, onRegionChange, bottomInset = 0 },
  ref,
) {
  const theme = useTheme();
  const cameraRef = useRef<CameraRef>(null);
  const lastPinPress = useRef(0);
  const [style, setStyle] = useState<object | string | null>(null);
  const { request: requestLocation, loading: locating } = useCurrentLocation();

  useImperativeHandle(ref, () => ({
    flyTo: (center, zoom = 14) =>
      cameraRef.current?.flyTo({
        center: [center.longitude, center.latitude],
        zoom,
        duration: 1200,
      }),
  }));

  useEffect(() => {
    let active = true;
    setStyle(null);
    loadMapStyle(mode)
      .then((s) => active && setStyle(s))
      .catch(() => active && setStyle(mapStyleUrl(mode)));
    return () => {
      active = false;
    };
  }, [mode]);

  const points = useMemo(
    () => clinics.filter((c) => c.approxLat != null && c.approxLng != null),
    [clinics],
  );

  const start = userLocation
    ?? (points[0] ? { latitude: points[0].approxLat!, longitude: points[0].approxLng! } : FALLBACK);

  // Glide to the user's location once it's known.
  useEffect(() => {
    if (userLocation) {
      cameraRef.current?.flyTo({
        center: [userLocation.longitude, userLocation.latitude],
        zoom: 13,
        duration: 1200,
      });
    }
  }, [userLocation?.latitude, userLocation?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const locateMe = async () => {
    const c = await requestLocation();
    if (c) cameraRef.current?.flyTo({ center: [c.longitude, c.latitude], zoom: 14, duration: 1500 });
  };

  if (!style) {
    return (
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? '#181C25' : '#F2F3F0' }]}
      />
    );
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={style as MapProps['mapStyle']}
        attribution
        logo={false}
        onPress={() => {
          // Tapping empty map dismisses the card; a pin tap fires its own onPress
          // a beat earlier, so ignore the map tap right after one.
          if (Date.now() - lastPinPress.current > 300) onSelect(null);
        }}
        onRegionDidChange={(e) => {
          const ns = e?.nativeEvent;
          const c = ns?.center; // [lng, lat]
          const b = ns?.bounds; // [west, south, east, north]
          if (c && c.length >= 2 && b && b.length >= 4) {
            onRegionChange?.({
              center: { latitude: c[1], longitude: c[0] },
              bounds: { west: b[0], south: b[1], east: b[2], north: b[3] },
            });
          }
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [start.longitude, start.latitude], zoom: userLocation ? 13 : 12 }}
        />
        <UserLocation />
        {points.map((cl) => {
          const selected = cl.id === selectedId;
          const color = selected ? theme.colors.accent : theme.colors.primary;
          return (
            <ViewAnnotation
              key={cl.id}
              lngLat={[cl.approxLng!, cl.approxLat!]}
              anchor="bottom"
              onPress={() => {
                lastPinPress.current = Date.now();
                onSelect(cl.id);
              }}
            >
              <View style={styles.markerWrap}>
                <View
                  style={[
                    styles.markerHead,
                    selected && styles.markerHeadSelected,
                    { backgroundColor: color },
                  ]}
                >
                  <FontAwesome5 name={kindIcon(cl.kind)} size={selected ? 18 : 16} color="#fff" />
                </View>
                <View style={[styles.markerTail, { borderTopColor: color }]} />
              </View>
            </ViewAnnotation>
          );
        })}
      </Map>

      <Pressable
        onPress={locateMe}
        style={[styles.fab, { backgroundColor: theme.colors.card, borderColor: theme.colors.border, bottom: 16 + bottomInset }]}
        hitSlop={8}
        accessibilityRole="button"
      >
        {locating ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <MaterialIcons name="my-location" size={22} color={theme.colors.primary} />
        )}
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  // Fixed, generous box so the native annotation frame never clips the round
  // marker into a square; the tail sits at the bottom edge (anchor="bottom").
  markerWrap: { width: 56, height: 64, alignItems: 'center', justifyContent: 'flex-end' },
  markerHead: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  markerHeadSelected: { width: 46, height: 46, borderRadius: 23 },
  markerTail: {
    marginTop: -3,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
