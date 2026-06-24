import { Linking } from 'react-native';

/** Open turn-by-turn directions to a coordinate in the device's maps app. */
export function openDirections(latitude: number, longitude: number): void {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  Linking.openURL(url).catch(() => { /* no maps handler */ });
}
