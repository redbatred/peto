import { Platform } from 'react-native';

/**
 * App-level environment constants.
 * Override by setting EXPO_PUBLIC_API_URL in your .env file.
 *
 * Android emulator cannot reach the host via "localhost" - use 10.0.2.2 instead.
 * For a physical device, set EXPO_PUBLIC_API_URL to your machine's LAN IP, e.g.:
 *   EXPO_PUBLIC_API_URL=http://192.168.1.x:4000
 */
function resolveDefaultHost(): string {
  // Android emulator reaches the host machine via 10.0.2.2.
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000';
  // On web, talk to the same host the app is served from (works for localhost
  // and LAN access alike), falling back to localhost outside the browser.
  if (Platform.OS === 'web') {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'localhost';
    return `http://${host}:4000`;
  }
  // iOS simulator can use localhost; a physical device needs EXPO_PUBLIC_API_URL.
  return 'http://localhost:4000';
}

export const SERVER_BASE_URL =
  (process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? resolveDefaultHost();

export const API_BASE_URL = SERVER_BASE_URL + '/api';

/**
 * Visual-preview flag for in-app payments. When EXPO_PUBLIC_PAYMENTS_PREVIEW=1
 * (set only on the preview OTA channel), the payment selector + result screen
 * are shown with a SIMULATED success so the flow can be reviewed before real
 * Mangopay keys exist. Never set this on the production channel.
 */
export const PAYMENTS_PREVIEW = process.env.EXPO_PUBLIC_PAYMENTS_PREVIEW === '1';

/**
 * Google Sign-In OAuth client IDs (created in Google Cloud Console).
 * Set these in your project `.env` (Expo exposes `EXPO_PUBLIC_*` to the app):
 *   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...apps.googleusercontent.com
 *   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...apps.googleusercontent.com
 *   EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=...apps.googleusercontent.com
 * The same IDs must be configured on the server (GOOGLE_*_CLIENT_ID) so it can
 * verify the resulting ID token. When unset, the Google button is hidden.
 */
export const GOOGLE_OAUTH = {
  webClientId:     process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID as string | undefined,
  iosClientId:     process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID as string | undefined,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID as string | undefined,
};

export const isGoogleConfigured = Object.values(GOOGLE_OAUTH).some(Boolean);
