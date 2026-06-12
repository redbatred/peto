import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import {
  Map,
  Camera,
  UserLocation,
  ViewAnnotation,
  type CameraRef,
  type MapProps,
} from '@maplibre/maplibre-react-native';
import { loadMapStyle, mapStyleUrl } from './mapStyle';
import type { Coords } from './useCurrentLocation';
import { useTheme } from '@/theme';

export interface LocationPickerMapHandle {
  /** Smoothly fly the camera to a point, optionally zooming in (search / locate-me). */
  flyTo: (c: Coords, zoom?: number) => void;
}

interface Props {
  initial: Coords;
  /** Current pin position (the parent owns it). */
  value: Coords;
  mode: 'light' | 'dark';
  /** Fired when the pin moves: tap the map, or drag the pin. */
  onChange: (c: Coords) => void;
}

function lngLatOf(e: { nativeEvent?: { lngLat?: [number, number] } }): Coords | null {
  const ll = e.nativeEvent?.lngLat;
  return ll ? { longitude: ll[0], latitude: ll[1] } : null;
}

/**
 * A real draggable pin (MapLibre ViewAnnotation): tap anywhere to drop it there,
 * or drag the pin itself - the icon moves with your finger rather than the map
 * sliding under a fixed marker. The style is fetched + patched before mount;
 * until then we show a themed placeholder.
 */
export const LocationPickerMap = forwardRef<LocationPickerMapHandle, Props>(
  ({ initial, value, mode, onChange }, ref) => {
    const theme = useTheme();
    const cameraRef = useRef<CameraRef>(null);
    const [style, setStyle] = useState<object | string | null>(null);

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

    useImperativeHandle(ref, () => ({
      flyTo: (c, zoom) =>
        cameraRef.current?.flyTo({
          center: [c.longitude, c.latitude],
          ...(zoom != null ? { zoom } : {}),
          duration: 1500,
        }),
    }));

    if (!style) {
      return (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? '#181C25' : '#F2F3F0' }]}
        />
      );
    }

    return (
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={style as MapProps['mapStyle']}
        attribution
        logo={false}
        onPress={(e) => {
          const c = lngLatOf(e as never);
          if (c) onChange(c);
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [initial.longitude, initial.latitude], zoom: 14 }}
        />
        <UserLocation />
        <ViewAnnotation
          lngLat={[value.longitude, value.latitude]}
          anchor="bottom"
          draggable
          onDragEnd={(e) => {
            const c = lngLatOf(e as never);
            if (c) onChange(c);
          }}
        >
          <View style={styles.pinWrap}>
            <View style={[styles.pinHead, { backgroundColor: theme.colors.primary, borderColor: theme.colors.background }]}>
              <Feather name="home" size={15} color={theme.colors.textOnPrimary} />
            </View>
            <View style={[styles.pinTail, { borderTopColor: theme.colors.primary }]} />
          </View>
        </ViewAnnotation>
      </Map>
    );
  },
);

LocationPickerMap.displayName = 'LocationPickerMap';

const styles = StyleSheet.create({
  // Fixed box so the native annotation frame doesn't clip the pin to a square.
  pinWrap: { width: 52, height: 60, alignItems: 'center', justifyContent: 'flex-end' },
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
});
