import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Map, Camera, type MapProps } from '@maplibre/maplibre-react-native';
import { loadMapStyle, mapStyleUrl } from './mapStyle';
import { useTheme } from '@/theme';

interface Props {
  latitude: number;
  longitude: number;
  mode: 'light' | 'dark';
}

/**
 * A small, non-interactive map snapshot for a shared-location chat bubble
 * (WhatsApp-style preview). Touches pass through (pointerEvents none) so tapping
 * the bubble opens the device maps app; a static pin marks the spot.
 */
export const LocationPreviewMap: React.FC<Props> = ({ latitude, longitude, mode }) => {
  const theme = useTheme();
  const [style, setStyle] = useState<object | string | null>(null);

  useEffect(() => {
    let active = true;
    loadMapStyle(mode)
      .then((s) => active && setStyle(s))
      .catch(() => active && setStyle(mapStyleUrl(mode)));
    return () => { active = false; };
  }, [mode]);

  if (!style) {
    return <View style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? '#181C25' : '#F2F3F0' }]} />;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={style as MapProps['mapStyle']}
        attribution={false}
        logo={false}
      >
        <Camera initialViewState={{ center: [longitude, latitude], zoom: 14 }} />
      </Map>
      {/* Center pin (the map is fixed on the shared coordinate). */}
      <View style={styles.pin} pointerEvents="none">
        <Feather name="map-pin" size={26} color={theme.colors.primary} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  pin: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    // Lift the pin tip onto the exact center point.
    paddingBottom: 22,
  },
});
