import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Map,
  Camera,
  UserLocation,
  type CameraRef,
  type MapProps,
} from '@maplibre/maplibre-react-native';
import { loadMapStyle, mapStyleUrl } from './mapStyle';
import type { Coords } from './useCurrentLocation';

export interface LocationPickerMapHandle {
  /** Smoothly fly the camera to a point, optionally zooming in (search / locate-me). */
  flyTo: (c: Coords, zoom?: number) => void;
}

interface Props {
  initial: Coords;
  mode: 'light' | 'dark';
  /** Fires once the map settles after a pan/zoom, with the new center. */
  onCenterChange: (c: Coords) => void;
  /** Fires when the user starts dragging the map. */
  onInteractionStart?: () => void;
}

/**
 * Center-pin map: the pin is a fixed overlay drawn by the parent; the map moves
 * underneath it, and we report the center coordinate on settle. Much easier to
 * aim on a phone than dragging a tiny marker.
 *
 * The style is fetched + patched (POI labels, lightened dark) before the map
 * mounts; until then we show a themed placeholder, then fall back to the plain
 * style URL if the patch fetch fails.
 */
export const LocationPickerMap = forwardRef<LocationPickerMapHandle, Props>(
  ({ initial, mode, onCenterChange, onInteractionStart }, ref) => {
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
      // flyTo does MapLibre's parabolic "swoop" (zoom out, glide, zoom in); a
      // target zoom + slightly longer duration makes arriving feel deliberate.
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
        onRegionWillChange={() => onInteractionStart?.()}
        onRegionDidChange={(e) => {
          const [longitude, latitude] = e.nativeEvent.center;
          onCenterChange({ latitude, longitude });
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{ center: [initial.longitude, initial.latitude], zoom: 14 }}
        />
        <UserLocation />
      </Map>
    );
  },
);

LocationPickerMap.displayName = 'LocationPickerMap';
