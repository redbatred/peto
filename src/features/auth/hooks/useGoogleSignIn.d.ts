// Type surface for the platform-resolved hook. Metro picks the real
// implementation at runtime (`useGoogleSignIn.native.tsx` on iOS/Android,
// `useGoogleSignIn.web.ts` on web); TypeScript can't follow the platform
// suffix from a bare import, so this declaration gives it the shared shape.
// Both implementations must keep returning exactly this.
export interface UseGoogleSignIn {
  /** Starts the Google sign-in flow and, on success, logs the user in. */
  signInWithGoogle: () => Promise<void>;
  /** True while a sign-in attempt is in flight. */
  isPending: boolean;
  /** Last error message to surface, or null. */
  error: string | null;
  /** Whether Google sign-in is configured and the button can start the flow. */
  available: boolean;
}

export function useGoogleSignIn(): UseGoogleSignIn;
