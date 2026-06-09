import Constants from 'expo-constants';

/**
 * Single source of truth for the app's version, read from the Expo config so it
 * never drifts from `app.json`. Use `APP_VERSION_LABEL` for display.
 */
export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';

const BUILD =
  Constants.expoConfig?.ios?.buildNumber ??
  (Constants.expoConfig?.android?.versionCode != null
    ? String(Constants.expoConfig.android.versionCode)
    : undefined);

/** e.g. "Version 1.0.3" (or "Version 1.0.3 (12)" when a build number is present). */
export const APP_VERSION_LABEL: string = BUILD ? `Version ${APP_VERSION} (${BUILD})` : `Version ${APP_VERSION}`;
