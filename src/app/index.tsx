import React from 'react';
import { Redirect } from 'expo-router';
import { secureStorage } from '@/lib/secureStorage';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';

/** Auth-aware root redirect. Returns null until all stores are hydrated. */
export default function Root() {
  const { isHydrated, accessToken, isGuest } = useAuthStore();
  const { isHydrated: bizHydrated, accessToken: bizToken } = useBusinessAuthStore();
  const [onboardingSeen, setOnboardingSeen] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    // secureStorage never rejects; a missing value resolves to null.
    secureStorage.getItem('peto_onboarding_seen').then((v) =>
      setOnboardingSeen(v === 'true'),
    );
  }, []);

  if (!isHydrated || !bizHydrated || onboardingSeen === null) return null;
  if (bizToken) return <Redirect href={'/(business)' as any} />;
  if (accessToken || isGuest) return <Redirect href="/(tabs)" />;
  if (!onboardingSeen) return <Redirect href="/onboarding" />;
  return <Redirect href="/sign-in" />;
}
