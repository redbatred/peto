/**
 * Safe replacement for `router.back()`.
 *
 * `router.back()` throws "The action 'GO_BACK' was not handled by any navigator"
 * whenever the navigation stack is empty - which happens when a screen is the
 * entry point (a deep link, a web page reload on a nested route, or any screen
 * reached via `router.replace`). This helper pops when there's history and
 * otherwise navigates to a fallback.
 *
 * The default fallback is the root route `/`, whose redirect resolves to the
 * correct home (tabs / business / onboarding) based on auth state - so it's
 * always a valid destination regardless of which app the screen belongs to.
 */
interface BackCapableRouter {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: any) => void;
}

export function goBack(router: BackCapableRouter, fallback: string = '/'): void {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
