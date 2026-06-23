import { useEffect } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator } from 'react-native';
import { useTheme } from '@/theme';

/**
 * Deep-link entry point. Email CTAs and Universal/App Links land here as
 * `/open?to=<screen>`; we validate the target against an allow-list (so the link
 * can't be abused to push arbitrary routes) and forward to it, falling back to
 * Home. The web `/open` bounce page sends `peto://open?to=...` here too, so both
 * the https universal link and the scheme go through one place.
 */
const ALLOWED = new Set([
  'verify-email',
  'forgot-password',
  'business-verify-email',
  'business-forgot-password',
  'appointment',
  'chat',
  'business-chat',
  'clinic',
  'peto-plus',
  'peto-pro',
  'payment-result',
]);

export default function OpenRoute() {
  const router = useRouter();
  const theme = useTheme();
  const { to } = useLocalSearchParams<{ to?: string }>();

  useEffect(() => {
    const raw = (Array.isArray(to) ? to[0] : to) ?? '';
    const path = raw.replace(/^\/+/, '');
    const segment = path.split(/[/?#]/)[0];
    if (path && ALLOWED.has(segment)) {
      router.replace(`/${path}` as never);
    } else {
      router.replace('/' as never);
    }
  }, [to, router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
      <ActivityIndicator color={theme.colors.primary} />
    </View>
  );
}
