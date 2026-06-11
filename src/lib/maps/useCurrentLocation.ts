import { useCallback, useState } from 'react';
import * as Location from 'expo-location';

export interface Coords {
  latitude: number;
  longitude: number;
}

type Status = 'idle' | 'requesting' | 'ready' | 'denied' | 'error';

/**
 * Thin wrapper around expo-location for one-shot "where am I" lookups. Works on
 * native and web (browser geolocation). Callers trigger `request()` from a
 * button so the OS permission prompt is tied to a clear user action.
 */
export function useCurrentLocation() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [status, setStatus] = useState<Status>('idle');

  const request = useCallback(async (): Promise<Coords | null> => {
    setStatus('requesting');
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') {
        setStatus('denied');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setCoords(next);
      setStatus('ready');
      return next;
    } catch {
      setStatus('error');
      return null;
    }
  }, []);

  return {
    coords,
    status,
    /** True only while actively fetching, for spinner states. */
    loading: status === 'requesting',
    denied: status === 'denied',
    request,
  };
}
