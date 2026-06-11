/**
 * Expo Router deep-link interceptor.
 *
 * Runs for every incoming deep link before the router resolves a route. We use
 * it to swallow the Google OAuth redirect (`com.peto.app:/oauthredirect?...`):
 * that URL is consumed by `expo-auth-session` via `WebBrowser.maybeCompleteAuthSession()`,
 * so the router must NOT try to navigate to `/oauthredirect` (which has no screen
 * and would otherwise render the "Unmatched Route" page on top of the sign-in).
 *
 * Any non-OAuth link is passed through untouched so push-notification and
 * universal-link routing keep working.
 */
export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string {
  if (path.includes('oauthredirect') || path.includes('id_token=') || path.includes('access_token=')) {
    // The auth session handles the token out of band; send the router home so
    // it never renders the unmatched-route screen for the bare redirect URL.
    return '/';
  }
  return path;
}
