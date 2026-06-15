import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';

interface Props {
  latitude: number;
  longitude: number;
  mode: 'light' | 'dark';
}

/**
 * Web fallback for the location-bubble preview (the native map is native-only).
 * Renders a themed placeholder with a pin so the bubble still reads as a location.
 */
export const LocationPreviewMap: React.FC<Props> = ({ mode }) => {
  const theme = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, styles.box, { backgroundColor: mode === 'dark' ? '#1E2530' : theme.colors.primarySoft }]}>
      <Feather name="map-pin" size={28} color={theme.colors.primary} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});
