import React, { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import type { Coords } from './useCurrentLocation';
import type { MapRegion } from './types';
import type { Clinic } from '@/types';

interface Props {
  clinics: Clinic[];
  userLocation?: Coords | null;
  selectedId?: string | null;
  mode: 'light' | 'dark';
  onSelect: (id: string | null) => void;
  onRegionChange?: (region: MapRegion) => void;
  bottomInset?: number;
}

export interface ClinicsMapHandle {
  flyTo: (center: Coords, zoom?: number) => void;
  dropPin: (center: Coords, label?: string) => void;
}

/**
 * Web fallback: the native MapLibre view isn't available in the browser build,
 * so we show a friendly placeholder. The list view remains fully usable on web.
 * Mirrors the native ref/props API so callers compile on both platforms.
 */
export const ClinicsMap = forwardRef<ClinicsMapHandle, Props>(function ClinicsMap(_props, ref) {
  const theme = useTheme();
  useImperativeHandle(ref, () => ({ flyTo: () => undefined, dropPin: () => undefined }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: theme.colors.surface }]}>
      <Feather name="map" size={34} color={theme.colors.textTertiary} />
      <AppText
        variant="bodySm"
        style={{ color: theme.colors.textSecondary, marginTop: 10, textAlign: 'center' }}
      >
        The clinics map is available in the Peto mobile app.{'\n'}Switch to the list to browse here.
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: 32 },
});
