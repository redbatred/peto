import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import type { Coords } from './useCurrentLocation';
import type { Clinic } from '@/types';

interface Props {
  clinics: Clinic[];
  userLocation?: Coords | null;
  selectedId?: string | null;
  mode: 'light' | 'dark';
  onSelect: (id: string | null) => void;
}

/**
 * Web fallback: the native MapLibre view isn't available in the browser build,
 * so we show a friendly placeholder. The list view remains fully usable on web.
 */
export const ClinicsMap: React.FC<Props> = () => {
  const theme = useTheme();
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
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: 32 },
});
