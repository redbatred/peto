import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { useTheme } from '@/theme';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useDialog } from '@/components/feedback/DialogProvider';
import { PLANS, type BillingPeriod, type EntitlementId } from './plans';
import { useEntitlements } from './useEntitlements';
import { useAppConfig } from './useAppConfig';
import { purchaseProduct, restorePurchases } from '@/lib/purchases';

/** Subscription paywall for Peto Plus (consumer) or Peto Pro (business). */
export const PaywallScreen: React.FC<{ planId: EntitlementId }> = ({ planId }) => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const dialog = useDialog();
  const { entitlements, available, refresh } = useEntitlements();
  const { freeMode } = useAppConfig();

  const plan = PLANS[planId];
  const [period, setPeriod] = useState<BillingPeriod>('annual');
  const [busy, setBusy] = useState(false);

  const price = plan.prices.find((p) => p.period === period) ?? plan.prices[0];
  const owned = entitlements[planId];
  // While the admin has free mode on, everything is unlocked, so we promote that
  // instead of asking for payment.
  const free = freeMode && !owned;
  const periodSuffix = period === 'annual' ? t('billing.perYr') : t('billing.perMo');

  const onSubscribe = async () => {
    if (!available) {
      void dialog.alert({ title: t('billing.comingSoonTitle'), message: t('billing.comingSoon') });
      return;
    }
    setBusy(true);
    try {
      const ent = await purchaseProduct(price.productId);
      await refresh();
      if (ent[planId]) {
        void dialog.alert({ title: t('billing.welcomeTitle', { name: plan.name }), message: t('billing.welcomeMsg') });
      }
    } catch {
      /* user cancelled or purchase failed - nothing to do */
    } finally {
      setBusy(false);
    }
  };

  const onRestore = async () => {
    if (!available) return;
    setBusy(true);
    try { await restorePurchases(); await refresh(); } finally { setBusy(false); }
  };

  return (
    <ScreenContainer padded={false}>
      <View style={styles.topBar}>
        <Pressable onPress={() => goBack(router)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Feather name="x" size={22} color={theme.colors.textSecondary} />
        </Pressable>
        {available && !owned ? (
          <Pressable onPress={onRestore} hitSlop={8} accessibilityRole="button">
            <AppText variant="bodySm" color="brand" style={{ fontWeight: '600' }}>{t('billing.restore')}</AppText>
          </Pressable>
        ) : <View />}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <Feather name={planId === 'pro' ? 'briefcase' : 'star'} size={40} color={theme.colors.primary} style={{ marginTop: 12 }} />
        <AppText variant="h1" align="center" style={{ marginTop: 14 }}>{plan.name}</AppText>
        <AppText variant="body" color="secondary" align="center" style={{ marginTop: 6, paddingHorizontal: 16 }}>
          {t(plan.taglineKey)}
        </AppText>

        {owned ? (
          <View style={[styles.memberCard, { backgroundColor: theme.colors.successSoft }]}>
            <Feather name="check-circle" size={20} color={theme.colors.success} />
            <AppText variant="body" style={{ flex: 1, marginLeft: 10 }}>
              {t('billing.memberBody', { name: plan.name })}
            </AppText>
          </View>
        ) : null}

        {free ? (
          <View style={[styles.memberCard, { backgroundColor: theme.colors.primarySoft }]}>
            <Feather name="gift" size={20} color={theme.colors.primary} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <AppText variant="bodySm" style={{ fontWeight: '700', color: theme.colors.primary }}>
                {t('billing.freeTitle')}
              </AppText>
              <AppText variant="bodySm" color="secondary" style={{ marginTop: 2 }}>
                {t('billing.freeBody', { name: plan.name })}
              </AppText>
            </View>
          </View>
        ) : null}

        {/* Benefits */}
        <View style={styles.benefits}>
          {plan.benefitKeys.map((key) => (
            <View key={key} style={styles.benefitRow}>
              <Feather name="check" size={18} color={theme.colors.primary} />
              <AppText variant="body" style={{ flex: 1 }}>{t(key)}</AppText>
            </View>
          ))}
        </View>

        {free ? (
          <PrimaryButton label={t('billing.freeCta')} fullWidth onPress={() => goBack(router)} style={{ marginTop: 24 }} />
        ) : !owned ? (
          <>
            {/* Billing period toggle */}
            <View style={[styles.segment, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              {(['annual', 'monthly'] as BillingPeriod[]).map((p) => {
                const active = period === p;
                const save = plan.prices.find((x) => x.period === p)?.savePct;
                return (
                  <Pressable
                    key={p}
                    onPress={() => setPeriod(p)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.segBtn, active && { backgroundColor: theme.colors.card, ...theme.shadows.sm }]}
                  >
                    <AppText variant="label" style={{ color: active ? theme.colors.textPrimary : theme.colors.textSecondary }}>
                      {p === 'annual' ? t('billing.annual') : t('billing.monthly')}
                    </AppText>
                    {p === 'annual' && save ? (
                      <View style={[styles.saveTag, { backgroundColor: theme.colors.primary }]}>
                        <AppText variant="caption" style={{ color: theme.colors.textOnPrimary, fontWeight: '700', fontSize: 10 }}>
                          {t('billing.save', { pct: save })}
                        </AppText>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Price */}
            <View style={styles.priceRow}>
              <AppText variant="h1">{price.display.all}</AppText>
              <AppText variant="body" color="secondary" style={{ marginLeft: 4 }}>{periodSuffix}</AppText>
            </View>
            <AppText variant="caption" color="secondary" align="center">
              {t('billing.approx', { value: price.display.eur })}
            </AppText>

            <PrimaryButton
              label={t('billing.getPlan', { name: plan.name })}
              fullWidth
              loading={busy}
              onPress={onSubscribe}
              style={{ marginTop: 18 }}
            />
            {!available ? (
              <AppText variant="caption" color="secondary" align="center" style={{ marginTop: 8 }}>
                {t('billing.comingSoon')}
              </AppText>
            ) : null}

            <AppText variant="caption" color="tertiary" align="center" style={{ marginTop: 14, paddingHorizontal: 8 }}>
              {t('billing.billedNote')}
            </AppText>

            <View style={styles.legalRow}>
              <Pressable onPress={() => router.push('/legal?doc=terms' as never)} hitSlop={6}>
                <AppText variant="caption" color="secondary">{t('billing.terms')}</AppText>
              </Pressable>
              <AppText variant="caption" color="tertiary">·</AppText>
              <Pressable onPress={() => router.push('/legal?doc=privacy' as never)} hitSlop={6}>
                <AppText variant="caption" color="secondary">{t('billing.privacy')}</AppText>
              </Pressable>
            </View>
          </>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    height: 44,
  },
  content: { paddingHorizontal: 24, paddingBottom: 40, alignItems: 'center' },
  memberCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 14, marginTop: 20, width: '100%' },
  benefits: { width: '100%', marginTop: 24, gap: 14 },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  segment: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4, marginTop: 28, width: '100%' },
  segBtn: { flex: 1, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  saveTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', marginTop: 20 },
  legalRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 14 },
});
