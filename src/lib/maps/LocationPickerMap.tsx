import React, { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import type { Coords } from './useCurrentLocation';

export interface LocationPickerMapHandle {
  flyTo: (c: Coords, zoom?: number) => void;
}

interface Props {
  initial: Coords;
  mode: 'light' | 'dark';
  onCenterChange: (c: Coords) => void;
  onInteractionStart?: () => void;
}

/**
 * Web fallback: the native MapLibre view isn't available in the browser build,
 * so we show a friendly placeholder. Search + manual confirm still work, so a
 * clinic can set its location from the web too (just without the live map).
 */
export const LocationPickerMap = forwardRef<LocationPickerMapHandle, Props>(({ }, ref) => {
  const theme = useTheme();
  useImperativeHandle(ref, () => ({ flyTo: () => {} }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: theme.colors.surface }]}>
      <Feather name="map" size={34} color={theme.colors.textTertiary} />
      <AppText variant="bodySm" style={{ color: theme.colors.textSecondary, marginTop: 10, textAlign: 'center' }}>
        Search for your address above, then confirm.{'\n'}The live map is available in the Peto mobile app.
      </AppText>
    </View>
  );
});

LocationPickerMap.displayName = 'LocationPickerMap';

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: 32 },
});
