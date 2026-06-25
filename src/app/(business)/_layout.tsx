import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, Slot, useSegments, useRouter } from 'expo-router';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  HouseIcon,
  CalendarCheckIcon,
  PawPrintIcon,
  UsersIcon,
  UserIcon,
  ReceiptIcon,
  StorefrontIcon,
} from 'phosphor-react-native';

import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useBusinessPushToken } from '@/features/business/hooks/useBusinessPushToken';
import { useBusinessNotifications } from '@/features/business/hooks/useBusinessNotifications';
import { useBusinessUnreadBadge } from '@/features/chat/useUnreadBadge';
import { useBusinessProfile } from '@/features/business/hooks/useBusinessProfile';
import { BottomTabBar, type TabItem } from '@/components/navigation/BottomTabBar';
import { useTabBarBackHandler } from '@/hooks/useTabBarBackHandler';
import { businessFocus } from '@/features/business/businessMode';
import { useBusinessOrders } from '@/features/business/hooks/useBusinessOrders';
import { useBusinessListings } from '@/features/business/hooks/useBusinessListings';
import { BusinessActiveOrdersBar } from '@/features/business/components/BusinessActiveOrdersBar';

export default function BusinessLayout() {
  const { accessToken } = useBusinessAuthStore();
  const router   = useRouter();
  const segments = useSegments();
  const theme    = useTheme();
  const insets   = useSafeAreaInsets();
  const { t }    = useTranslation();

  // Register push token so the business receives booking notifications
  useBusinessPushToken();
  // Foreground handler + tap routing for booking/chat notifications
  useBusinessNotifications();
  // Keep the app-icon unread badge in sync with the clinic's conversations
  useBusinessUnreadBadge();
  // Fetch + sync clinic data into the auth store (avoids SecureStore size limit)
  useBusinessProfile();

  // segments inside this group look like ['(business)'] (dashboard) or
  // ['(business)', 'bookings']; detail screens are ['(business)', 'booking', '[id]'].
  const screen    = (segments as string[])[1];
  const activeKey = screen ? `/(business)/${screen}` : '/(business)';

  // Store-only businesses don't take bookings — they sell products, so their app
  // swaps Bookings -> Orders and Pets -> Shop. Service businesses are unchanged.
  const clinic    = useBusinessAuthStore((s) => s.clinic);
  const { orders } = useBusinessOrders();
  const { listings } = useBusinessListings();

  const dashboardTab: TabItem = {
    key: '/(business)',
    label: t('business.navDashboard'),
    renderIcon: ({ color, size, active }) => (
      <HouseIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
    ),
  };
  const customersTab: TabItem = {
    key: '/(business)/customers',
    label: t('business.navCustomers'),
    renderIcon: ({ color, size, active }) => (
      <UsersIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
    ),
  };
  const profileTab: TabItem = {
    key: '/(business)/profile',
    label: t('business.navProfile'),
    renderIcon: ({ color, size, active }) => (
      <UserIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
    ),
  };

  const bookingsTab: TabItem = {
    key: '/(business)/bookings',
    label: t('business.navBookings'),
    renderIcon: ({ color, size, active }) => (
      <CalendarCheckIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
    ),
  };
  const pendingOrders = orders.filter((o) => o.status === 'pending').length;
  const ordersTab = (raised: boolean): TabItem => ({
    key: '/(business)/orders',
    label: t('business.navOrders'),
    raised,
    renderIcon: ({ color, size, active }) => (
      <View>
        <ReceiptIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
        {pendingOrders > 0 ? (
          <View style={[styles.tabBadge, { backgroundColor: theme.colors.danger, borderColor: theme.colors.background }]}>
            <Text style={styles.tabBadgeText}>{pendingOrders > 9 ? '9+' : pendingOrders}</Text>
          </View>
        ) : null}
      </View>
    ),
  });

  // Store-only: Orders + Shop. A vet/groomer that ALSO sells (focus "both") keeps
  // Bookings but gets a raised Orders tab so it has a real home to accept orders;
  // Pets + Shop move to dashboard shortcuts. Service-only is unchanged.
  const focus = businessFocus(clinic, (listings?.length ?? 0) > 0 || orders.length > 0);
  const tabs: TabItem[] =
    focus === 'store'
      ? [
          dashboardTab,
          ordersTab(false),
          {
            key: '/(business)/listings',
            label: t('business.navShop'),
            raised: true,
            renderIcon: ({ color, size, active }) => (
              <StorefrontIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
            ),
          },
          customersTab,
          profileTab,
        ]
      : focus === 'both'
        ? [dashboardTab, bookingsTab, ordersTab(true), customersTab, profileTab]
        : [
            dashboardTab,
            bookingsTab,
            {
              key: '/(business)/pets',
              label: t('business.navPets'),
              raised: true,
              renderIcon: ({ color, size, active }) => (
                <PawPrintIcon size={size} color={color} weight={active ? 'fill' : 'regular'} />
              ),
            },
            customersTab,
            profileTab,
          ];

  const navigate = (key: string) => {
    router.navigate(key as never);
  };

  useTabBarBackHandler({
    isTabRoot: tabs.some((t) => t.key === activeKey),
    isHome: activeKey === '/(business)',
    goHome: () => router.navigate('/(business)' as never),
  });

  if (!accessToken) {
    return <Redirect href={'/sign-in' as any} />;
  }

  return (
    // BottomTabBar adds the bottom inset itself so its background reaches the
    // screen edge; no bottom safe-area padding on the container.
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaInsetsContext.Provider value={{ ...insets, bottom: 0 }}>
        <View style={{ flex: 1 }}>
          <Slot />
        </View>
      </SafeAreaInsetsContext.Provider>
      {/* Persistent live order bar (any business that takes orders), above the tab
          bar. Hidden on the Orders tab itself, where it'd be redundant. */}
      {focus !== 'services' && activeKey !== '/(business)/orders' ? <BusinessActiveOrdersBar /> : null}
      <BottomTabBar
        tabs={tabs}
        activeKey={activeKey}
        onTabPress={navigate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBadge: {
    position: 'absolute', top: -5, right: -9, minWidth: 16, height: 16, borderRadius: 8,
    paddingHorizontal: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  tabBadgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },
});
