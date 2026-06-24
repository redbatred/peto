import React from 'react';
import { View } from 'react-native';
import { Slot, useSegments, useRouter } from 'expo-router';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  StethoscopeIcon,
  CalendarCheckIcon,
  BellSimpleIcon,
  HandHeartIcon,
  UserIcon,
} from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import { BottomTabBar, type TabItem } from '@/components/navigation/BottomTabBar';
import { useTheme } from '@/theme';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useTabBarBackHandler } from '@/hooks/useTabBarBackHandler';
import { useReminders } from '@/store/RemindersContext';
import { ReviewPromptHost } from '@/features/reviews/ReviewPromptHost';
import { OrderReviewPromptHost } from '@/features/reviews/OrderReviewPromptHost';
import { CartBar } from '@/features/storefront/components/CartBar';
import { ActiveOrderBar } from '@/features/storefront/components/ActiveOrderBar';
import { useConsumerUnreadBadge } from '@/features/chat/useUnreadBadge';

export default function TabLayout() {
  const router       = useRouter();
  const segments     = useSegments();
  const theme        = useTheme();
  const insets       = useSafeAreaInsets();
  const { reminders } = useReminders();
  const { t }        = useTranslation();

  usePushNotifications();
  useConsumerUnreadBadge();

  const overdueCount = reminders.filter((r) => r.status === 'overdue').length;

  // segments inside this group look like ['(tabs)'] (home) or ['(tabs)', 'pets'].
  const screen   = (segments as string[])[1];
  const activeKey = screen ? `/${screen}` : '/';

  const tabs: TabItem[] = [
    {
      key: '/',
      label: t('tabs.home'),
      renderIcon: ({ color, size, active }) => (
        <HandHeartIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
      ),
    },
    {
      key: '/appointments',
      label: t('tabs.visits'),
      renderIcon: ({ color, size, active }) => (
        <CalendarCheckIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
      ),
    },
    {
      key: '/vets',
      label: t('tabs.vets'),
      raised: true,
      renderIcon: ({ color, size, active }) => (
        <StethoscopeIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
      ),
    },
    {
      key: '/reminders',
      label: t('tabs.care'),
      renderIcon: ({ color, size, active }) => (
        <View style={{ position: 'relative' }}>
          <BellSimpleIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
          {overdueCount > 0 && (
            <View
              style={{
                position:        'absolute',
                top:             -2,
                right:           -4,
                width:           8,
                height:          8,
                borderRadius:    4,
                backgroundColor: theme.colors.accent,
              }}
            />
          )}
        </View>
      ),
    },
    {
      key: '/profile',
      label: t('tabs.profile'),
      renderIcon: ({ color, size, active }) => (
        <UserIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
      ),
    },
  ];

  const navigate = (key: string) => {
    const route = key === '/' ? '/(tabs)/' : `/(tabs)${key}`;
    router.navigate(route as never);
  };

  const isHome = activeKey === '/';
  useTabBarBackHandler({
    isTabRoot: tabs.some((t) => t.key === activeKey),
    isHome,
    goHome: () => router.navigate('/(tabs)/' as never),
  });

  return (
    // No bottom safe-area padding here: the BottomTabBar adds the home-indicator
    // inset itself so its background reaches the screen's bottom edge (instead of
    // floating above it with a gap). Screens still get bottom:0 via the provider.
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
        <View style={{ flex: 1 }}>
          <Slot />
        </View>
      </SafeAreaInsetsContext.Provider>
      {/* Persistent order tracking + cart access on any tab, above the tab bar. */}
      <ActiveOrderBar />
      <CartBar docked onPress={() => router.push('/checkout' as never)} />
      <BottomTabBar
        tabs={tabs}
        activeKey={activeKey}
        onTabPress={navigate}
      />
      <ReviewPromptHost />
      <OrderReviewPromptHost />
    </View>
  );
}
