import React, { useState } from 'react';
import { Dimensions, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { PawPrintIcon } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { useBusinessOrders } from './hooks/useBusinessOrders';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { formatMoney } from '@/utils/money';

const H_PAD = 20;
const STAT_W = (Dimensions.get('window').width - H_PAD * 2 - 12) / 2;

export const BusinessStoreEarnings: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { orders, isLoading, refetch } = useBusinessOrders();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => { setRefreshing(true); await refetch(); setRefreshing(false); };

  const fulfilled = orders.filter((o) => o.status === 'fulfilled');
  const currency = orders[0]?.currency ?? 'ALL';
  const totalSales = fulfilled.reduce((s, o) => s + o.totalCents, 0);
  const monthKey = (iso: string) => iso.slice(0, 7);
  const thisMonth = monthKey(new Date().toISOString());
  const thisMonthSales = fulfilled.filter((o) => monthKey(o.createdAt) === thisMonth).reduce((s, o) => s + o.totalCents, 0);
  const pending = orders.filter((o) => o.status === 'pending').length;
  const avgOrder = fulfilled.length ? Math.round(totalSales / fulfilled.length) : 0;

  // Sales grouped by month (most recent first).
  const byMonth = new Map<string, number>();
  fulfilled.forEach((o) => byMonth.set(monthKey(o.createdAt), (byMonth.get(monthKey(o.createdAt)) ?? 0) + o.totalCents));
  const months = [...byMonth.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);

  if (isLoading && orders.length === 0) return <LoadingState />;

  return (
    <ScreenContainer padded={false} bottomSafe={false}>
      <BusinessHeader title={t('business.salesTitle')} backMode onLeftPress={() => router.back()} />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 8, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {/* Hero: total sales */}
        <Card elevated style={{ backgroundColor: theme.colors.primarySoft, overflow: 'hidden' }}>
          <View style={styles.pawAccent} pointerEvents="none">
            <PawPrintIcon size={104} color={theme.colors.primary} weight="fill" />
          </View>
          <AppText variant="label" color="secondary">{t('business.salesTotalLabel')}</AppText>
          <AppText variant="h1" style={{ marginTop: 6, color: theme.colors.primary }}>{formatMoney(totalSales, currency)}</AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 6 }}>{t('business.salesTotalSub')}</AppText>
        </Card>

        {/* Quick stats: the same 2-up grid used on the Earnings screen */}
        <View style={styles.statGrid}>
          <BusinessStatCard icon="calendar"     color={theme.colors.primary} value={formatMoney(thisMonthSales, currency)} label={t('business.salesThisMonth')} width={STAT_W} />
          <BusinessStatCard icon="check-circle" color={theme.colors.success} value={`${fulfilled.length}`} label={t('business.salesOrdersFulfilled')} width={STAT_W} />
          <BusinessStatCard icon="clock"        color={theme.colors.warning} value={`${pending}`} label={t('business.storeDashPending')} width={STAT_W} />
          <BusinessStatCard icon="shopping-bag" color={theme.colors.primary} value={formatMoney(avgOrder, currency)} label={t('business.salesAvgOrder')} width={STAT_W} />
        </View>

        {/* By month */}
        {months.length === 0 ? (
          <EmptyState title={t('business.salesEmptyTitle')} description={t('business.salesEmptyBody')} />
        ) : (
          <View style={{ marginTop: 4 }}>
            <SectionHeader title={t('business.salesByMonth')} />
            <Card padded={false}>
              {months.map(([m, cents], i) => (
                <View key={m}>
                  <View style={styles.monthRow}>
                    <AppText variant="body" style={{ fontWeight: '600' }}>{format(new Date(`${m}-01T00:00:00`), 'MMMM yyyy')}</AppText>
                    <AppText variant="body" style={{ fontWeight: '700', color: theme.colors.primary }}>{formatMoney(cents, currency)}</AppText>
                  </View>
                  {i < months.length - 1 ? <View style={[styles.divider, { backgroundColor: theme.colors.divider }]} /> : null}
                </View>
              ))}
            </Card>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  pawAccent: { position: 'absolute', right: -14, bottom: -22, opacity: 0.12 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginVertical: 16 },
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  divider: { height: 1, marginHorizontal: 16 },
});
