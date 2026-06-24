import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Dimensions, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { PawPrintIcon } from 'phosphor-react-native';
import { format } from 'date-fns';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge, type BadgeTone } from '@/components/feedback/Badge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { formatMoney, formatMoneyList } from '@/utils/money';
import { useCommissionSummary, type CommissionStatement, type CommissionEntryDTO } from './hooks/useCommissionSummary';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import { isStoreOnly } from '@/features/business/businessMode';
import { BusinessStoreEarnings } from './BusinessStoreEarnings';

const H_PAD = 20;
const SCREEN_W = Dimensions.get('window').width;
const STAT_W = (SCREEN_W - H_PAD * 2 - 12) / 2;

const STATEMENT_TONE: Record<CommissionStatement['status'], BadgeTone> = {
  issued: 'warning',
  paid: 'success',
  void: 'neutral',
};
const ENTRY_TONE: Record<CommissionEntryDTO['status'], BadgeTone> = {
  pending: 'warning',
  billed: 'neutral',
  settled_in_app: 'success',
  void: 'neutral',
};

export const BusinessEarningsScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { summary, isLoading, isError, refetch } = useCommissionSummary();
  const [refreshing, setRefreshing] = useState(false);
  const storeMode = isStoreOnly(useBusinessAuthStore((s) => s.clinic));

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const isFree = summary?.freeMode ?? false;
  const owed = summary?.outstanding ?? [];
  const hasOwed = owed.length > 0;
  const heroColor = isFree ? theme.colors.secondary : theme.colors.primary;
  const heroBg = isFree ? theme.colors.secondarySoft : theme.colors.primarySoft;
  const noHistory = !!summary && summary.recentEntries.length === 0 && summary.statements.length === 0;

  const statementStatusLabel = (s: CommissionStatement['status']) =>
    s === 'paid' ? t('business.statusPaid') : s === 'void' ? t('business.statusVoid') : t('business.statusDue');
  const entryStatusLabel = (s: CommissionEntryDTO['status']) =>
    s === 'settled_in_app' ? t('business.commissionSettled')
      : s === 'billed' ? t('business.commissionBilled')
        : s === 'void' ? t('business.statusVoid')
          : t('business.commissionPending');

  // Stores earn from product sales, not booking commission — show Sales instead.
  if (storeMode) return <BusinessStoreEarnings />;

  return (
    <ScreenContainer padded={false} bottomSafe={false}>
      <BusinessHeader title={t('business.earningsTitle')} backMode onLeftPress={() => router.back()} />

      {isLoading && !summary ? (
        <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : isError && !summary ? (
        <View style={styles.center}><ErrorState onRetry={refetch} /></View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
        >
          {/* Hero: amount owed (or a friendly free / all-settled state) */}
          <Card elevated style={{ backgroundColor: heroBg, overflow: 'hidden' }}>
            <View style={styles.pawAccent} pointerEvents="none">
              <PawPrintIcon size={104} color={heroColor} weight="fill" />
            </View>
            {isFree ? (
              <>
                <AppText variant="label" color="secondary">{t('business.earningsFreeTitle')}</AppText>
                <AppText variant="h1" style={{ marginTop: 6, color: heroColor }}>{formatMoney(0, owed[0]?.currency ?? 'ALL')}</AppText>
                <AppText variant="body" color="secondary" style={{ marginTop: 6 }}>{t('business.earningsFreeBody')}</AppText>
              </>
            ) : (
              <>
                <AppText variant="label" color="secondary">{t('business.earningsOwed')}</AppText>
                <AppText variant="h1" style={{ marginTop: 6, color: hasOwed ? theme.colors.primary : theme.colors.success }}>
                  {hasOwed ? formatMoneyList(owed) : formatMoney(0, owed[0]?.currency ?? 'ALL')}
                </AppText>
                <AppText variant="body" color="secondary" style={{ marginTop: 6 }}>
                  {hasOwed ? t('business.earningsOwedSub') : t('business.earningsAllSettled')}
                </AppText>
                <View style={{ flexDirection: 'row', marginTop: 12 }}>
                  <Badge tone="neutral" label={t('business.earningsRateBadge', { pct: summary?.commissionPct ?? 0 })} />
                </View>
              </>
            )}
          </Card>

          {/* Quick stats */}
          <View style={styles.statRow}>
            <BusinessStatCard
              icon="trending-up"
              color={theme.colors.warning}
              value={formatMoneyList(summary?.pendingThisMonth)}
              label={t('business.earningsThisMonth')}
              width={STAT_W}
            />
            <BusinessStatCard
              icon="check-circle"
              color={theme.colors.success}
              value={formatMoneyList(summary?.lifetimePaid)}
              label={t('business.earningsLifetimePaid')}
              width={STAT_W}
            />
          </View>

          {/* How billing works */}
          <Card style={{ marginTop: 16 }}>
            <AppText variant="label" style={{ marginBottom: 12 }}>{t('business.earningsHowTitle')}</AppText>
            {[
              { icon: 'check-circle' as const, text: t('business.earningsHow1') },
              { icon: 'file-text' as const, text: t('business.earningsHow2') },
              { icon: 'smartphone' as const, text: t('business.earningsHow3') },
            ].map((row, i) => (
              <View key={i} style={styles.howRow}>
                <Feather name={row.icon} size={18} color={theme.colors.primary} />
                <AppText variant="body" color="secondary" style={{ flex: 1 }}>{row.text}</AppText>
              </View>
            ))}
          </Card>

          {noHistory ? (
            <View style={{ marginTop: 32 }}>
              <EmptyState
                icon={<PawPrintIcon size={40} color={theme.colors.primary} weight="fill" />}
                title={t('business.earningsEmptyTitle')}
                description={t('business.earningsEmptyBody')}
              />
            </View>
          ) : null}

          {/* Statements */}
          {summary && summary.statements.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <SectionHeader title={t('business.earningsStatements')} />
              {summary.statements.map((s) => (
                <Card key={s.id} style={{ marginBottom: 10 }}>
                  <View style={styles.lineRow}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" style={styles.amount}>{formatMoney(s.totalCents, s.currency)}</AppText>
                      <AppText variant="caption" color="secondary">
                        {t('business.earningsIssuedOn', { date: format(new Date(s.issuedAt), 'd MMM yyyy') })}
                      </AppText>
                    </View>
                    <Badge tone={STATEMENT_TONE[s.status]} label={statementStatusLabel(s.status)} />
                  </View>
                </Card>
              ))}
            </View>
          ) : null}

          {/* Recent commission */}
          {summary && summary.recentEntries.length > 0 ? (
            <View style={{ marginTop: 24 }}>
              <SectionHeader title={t('business.earningsRecent')} />
              {summary.recentEntries.map((e) => (
                <Card key={e.id} style={{ marginBottom: 10 }}>
                  <View style={styles.lineRow}>
                    <View style={{ flex: 1 }}>
                      <AppText variant="body" numberOfLines={1}>
                        {e.serviceName ?? t('business.earningsBooking')}
                        {e.petName ? ` · ${e.petName}` : ''}
                      </AppText>
                      <AppText variant="caption" color="secondary">
                        {e.startsAt ? format(new Date(e.startsAt), 'd MMM yyyy') : ''}
                      </AppText>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <AppText variant="body" style={styles.amount}>{formatMoney(e.amountCents, e.currency)}</AppText>
                      <Badge tone={ENTRY_TONE[e.status]} label={entryStatusLabel(e.status)} />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pawAccent: { position: 'absolute', right: -14, top: -14, opacity: 0.16, transform: [{ rotate: '15deg' }] },
  statRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontWeight: '700' },
});
