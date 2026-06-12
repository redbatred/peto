import type * as SentryRN from '@sentry/react-native';

/**
 * Crash + error reporting. Entirely opt-in: nothing is initialised (and the
 * native module is never even loaded) unless EXPO_PUBLIC_SENTRY_DSN is set, so
 * local Expo Go runs behave exactly as before.
 *
 * IMPORTANT - OTA safety: @sentry/react-native ships native code, which existing
 * over-the-air builds do NOT have. We therefore `require` it lazily, only when
 * reporting is actually enabled (DSN set + production), which existing OTA builds
 * never are. So pushing this JS over OTA can't load a missing native module.
 * The native SDK only ships in a fresh EAS build (via the app.json config plugin).
 */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Whether reporting is active for this build. */
export const sentryEnabled = !!dsn && !__DEV__;

let cached: typeof SentryRN | null = null;
function lib(): typeof SentryRN {
  if (!cached) cached = require('@sentry/react-native') as typeof SentryRN;
  return cached;
}

export function initSentry() {
  if (!sentryEnabled) return;
  lib().init({
    dsn,
    environment: process.env.EXPO_PUBLIC_ENV ?? 'production',
    // Opt-in performance tracing; default off to keep event volume predictable.
    tracesSampleRate: Number(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0),
    // PII like IPs is not needed to debug crashes.
    sendDefaultPii: false,
  });
}

/** Report a caught error (no-op when reporting is disabled). */
export function reportError(error: unknown, context?: Record<string, unknown>) {
  if (!sentryEnabled) return;
  lib().captureException(error, context ? { extra: context } : undefined);
}

/**
 * Wrap the root component so navigation + render errors are captured. When
 * reporting is disabled this returns the component untouched (and never loads
 * the native SDK).
 */
export function withSentry<C>(component: C): C {
  return sentryEnabled ? (lib().wrap(component as never) as C) : component;
}
