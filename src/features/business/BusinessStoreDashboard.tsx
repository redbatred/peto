import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { useBusinessListings } from './hooks/useBusinessListings';
import { useBusinessOrders } from './hooks/useBusinessOrders';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { EmptyState } from '@/components/feedback/EmptyState';
import { QuickActionCard } from '@/components/cards/QuickActionCard';
import { resolveToneColors, type QuickActionTone } from '@/utils/toneUtils';
import { formatMoney } from '@/utils/money';
import type { OrderStatus } from '@/types';

const H_PAD = 20;

const ACTIONS: Array<{ labelKey: string; icon: React.ComponentProps<typeof Feather>['name']; tone: QuickActionTone; route: string }> = [
  { labelKey: 'business.navShop',                 icon: 'shopping-bag',   tone: 'primary',   route: '/(business)/listings' },
  { labelKey: 'business.navOrders',               icon: 'file-text',      tone: 'secondary', route: '/(business)/orders' },
  { labelKey: 'business.navCustomers',            icon: 'users',          tone: 'accent',    route: '/(business)/customers' },
  { labelKey: 'business.dashboardActionMessages', icon: 'message-circle', tone: 'primary',   route: '/business-messages' },
];

const STATUS_TONE: Record<OrderStatus, 'warning' | 'primary' | 'success' | 'danger'> = {
  pending: 'warning', confirmed: 'primary', preparing: 'primary', ready: 'success',
  out_for_delivery: 'primary', fulfilled: 'success', canceled: 'danger',
};
const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'business.ordersStatusPending', confirmed: 'business.ordersStatusConfirmed',
  preparing: 'tracking.preparing', ready: 'tracking.ready', out_for_delivery: 'tracking.outForDelivery',
  fulfilled: 'business.ordersStatusFulfilled', canceled: 'business.ordersStatusCanceled',
};

export const BusinessStoreDashboard: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const clinic = useBusinessAuthStore((s) => s.clinic);
  const { listings, refetch: refetchListings } = useBusinessListings();
  const { orders, refetch: refetchOrders } = useBusinessOrders();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => { setRefreshing(true); await Promise.all([refetchListings(), refetchOrders()]); setRefreshing(false); };

  const available = listings.filter((l) => l.available).length;
  const outOfStock = listings.length - available;
  const pending = orders.filter((o) => o.status === 'pending').length;
  const today = new Date().toDateString();
  const ordersToday = orders.filter((o) => new Date(o.createdAt).toDateString() === today).length;
  const revenue = orders.filter((o) => o.status === 'fulfilled').reduce((s, o) => s + o.totalCents, 0);
  const currency = orders[0]?.currency ?? listings[0]?.currency ?? 'ALL';
  const recent = orders.slice(0, 4);

  return (
    <ScreenContainer padded={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        <BusinessHeader paddingHorizontal={H_PAD} onRightPress={() => router.push('/business-notifications' as never)} />

        <View style={{ paddingHorizontal: H_PAD, marginTop: 20, marginBottom: 24 }}>
          <AppText variant="h1" numberOfLines={2}>{clinic?.name ?? t('business.dashboardYourBusiness')}</AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 4 }}>{t('business.storeDashSubtitle')}</AppText>
        </View>

        {/* Stats */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 12, paddingBottom: 4 }}>
          <BusinessStatCard icon="dollar-sign"  color={theme.colors.success} value={formatMoney(revenue, currency)} label={t('business.storeDashRevenue')} width={160} />
          <BusinessStatCard icon="clock"        color={theme.colors.warning} value={`${pending}`}   label={t('business.storeDashPending')} width={150} />
          <BusinessStatCard icon="shopping-cart" color={theme.colors.primary} value={`${ordersToday}`} label={t('business.storeDashOrdersToday')} width={150} />
          <BusinessStatCard icon="shopping-bag" color={theme.colors.primary} value={`${listings.length}`} label={t('business.listingsStatProducts')} width={150} />
          <BusinessStatCard icon="alert-circle" color={outOfStock > 0 ? theme.colors.danger : theme.colors.textTertiary} value={`${outOfStock}`} label={t('business.storeDashOutOfStock')} width={150} />
        </ScrollView>

        {/* Quick actions */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 28 }}>
          <SectionHeader title={t('business.dashboardQuickActions')} />
          <View style={styles.quickRow}>
            {ACTIONS.map((a) => {
              const { fg } = resolveToneColors(a.tone, theme);
              return (
                <QuickActionCard
                  key={a.labelKey}
                  label={t(a.labelKey)}
                  tone={a.tone}
                  onPress={() => router.push(a.route as never)}
                  icon={<Feather name={a.icon} size={22} color={fg} />}
                />
              );
            })}
          </View>
        </View>

        {/* Recent orders */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: 28 }}>
          <SectionHeader title={t('business.storeDashRecentOrders')} onActionPress={() => router.push('/(business)/orders' as never)} actionLabel={t('common.seeAll')} />
          {recent.length === 0 ? (
            <EmptyState title={t('business.ordersEmptyTitle')} description={t('business.ordersEmptyDescription')} />
          ) : (
            <View style={{ gap: 10 }}>
              {recent.map((o) => {
                const count = o.items.reduce((s, i) => s + i.qty, 0);
                return (
                  <Card key={o.id} onPress={() => router.push('/(business)/orders' as never)}>
                    <View style={styles.orderRow}>
                      <View style={{ flex: 1 }}>
                        <AppText variant="bodySm" style={{ fontWeight: '700' }} numberOfLines={1}>{o.user?.fullName ?? t('business.ordersGuest')}</AppText>
                        <AppText variant="caption" color="secondary">{t('business.ordersItemCount', { count })}</AppText>
                      </View>
                      <View style={{ alignItems: 'flex-end', gap: 4 }}>
                        <AppText variant="bodySm" style={{ fontWeight: '700', color: theme.colors.primary }}>{formatMoney(o.totalCents, o.currency)}</AppText>
                        <Badge label={t(STATUS_LABEL[o.status])} tone={STATUS_TONE[o.status]} />
                      </View>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  quickRow: { flexDirection: 'row', gap: 12 },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
