import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { PawPrintIcon } from 'phosphor-react-native';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { formatMoney } from '@/utils/money';
import { PAYMENTS_PREVIEW } from '@/lib/config';
import {
  fetchBookingPaymentInfo,
  fetchBookingPaymentStatus,
  runBookingCheckout,
  type BookingPaymentInfo,
} from '@/lib/payments';

type Phase = 'opening' | 'confirming' | 'succeeded' | 'failed' | 'pending' | 'unavailable';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Props {
  appointmentId: string;
  autoStart: boolean;
}

export const PaymentResultScreen: React.FC<Props> = ({ appointmentId, autoStart }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('opening');
  const [info, setInfo] = useState<BookingPaymentInfo | null>(null);
  const started = useRef(false);

  const goToBooking = () => router.replace(`/appointment/${appointmentId}` as never);

  /** Poll the backend (the source of truth) for the resolved outcome. */
  const poll = useCallback(async () => {
    setPhase('confirming');
    for (let i = 0; i < 6; i++) {
      try {
        const s = await fetchBookingPaymentStatus(appointmentId);
        if (s.status === 'succeeded') { setPhase('succeeded'); return; }
        if (s.status === 'failed') { setPhase('failed'); return; }
      } catch { /* keep polling */ }
      await delay(1500);
    }
    setPhase('pending');
  }, [appointmentId]);

  const pay = useCallback(async () => {
    setPhase('opening');
    // Preview channel: simulate the happy path (no network, no real charge).
    if (PAYMENTS_PREVIEW) {
      await delay(1000);
      setPhase('confirming');
      await delay(1500);
      setPhase('succeeded');
      return;
    }
    const outcome = await runBookingCheckout(appointmentId);
    if (outcome === 'unavailable') { setPhase('unavailable'); return; }
    await poll();
  }, [appointmentId, poll]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      let current: BookingPaymentInfo | null = null;
      try { current = await fetchBookingPaymentInfo(appointmentId); setInfo(current); } catch { /* ignore */ }
      if (current?.status === 'succeeded') { setPhase('succeeded'); return; }
      if (current && !current.enabled && !PAYMENTS_PREVIEW) { setPhase('unavailable'); return; }
      if (autoStart) await pay();
      else await poll();
    })();
  }, [appointmentId, autoStart, pay, poll]);

  const amount = info ? formatMoney(info.amountCents, info.currency) : '';

  // ── Per-phase content ───────────────────────────────────────────────────────
  const busy = phase === 'opening' || phase === 'confirming';

  const config: Record<Phase, {
    icon: React.ComponentProps<typeof Feather>['name'];
    color: string;
    title: string;
    body: string;
  }> = {
    opening:     { icon: 'clock',        color: theme.colors.primary, title: t('payment.openingTitle'),     body: t('payment.confirmingBody') },
    confirming:  { icon: 'clock',        color: theme.colors.primary, title: t('payment.confirmingTitle'),  body: t('payment.confirmingBody') },
    succeeded:   { icon: 'check-circle', color: theme.colors.success, title: t('payment.successTitle'),     body: t('payment.successBody') },
    failed:      { icon: 'x-circle',     color: theme.colors.danger,  title: t('payment.failedTitle'),      body: t('payment.failedBody') },
    pending:     { icon: 'clock',        color: theme.colors.warning, title: t('payment.pendingTitle'),     body: t('payment.pendingBody') },
    unavailable: { icon: 'info',         color: theme.colors.textSecondary, title: t('payment.unavailableTitle'), body: t('payment.unavailableBody') },
  };

  return (
    <ScreenContainer>
      <View style={styles.center}>
        {busy ? (
          <>
            <View style={styles.iconWrap}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <PawPrintIcon size={22} color={theme.colors.primary} weight="fill" style={styles.pawOnSpinner} />
            </View>
            <AppText variant="h3" align="center" style={{ marginTop: 20 }}>
              {phase === 'opening' ? t('payment.openingTitle') : t('payment.confirmingTitle')}
            </AppText>
            <AppText variant="body" color="secondary" align="center" style={{ marginTop: 8 }}>
              {t('payment.confirmingBody')}
            </AppText>
          </>
        ) : (
          <>
            <Feather name={config[phase].icon} size={64} color={config[phase].color} />
            <AppText variant="h2" align="center" style={{ marginTop: 18 }}>{config[phase].title}</AppText>
            {phase === 'succeeded' && amount ? (
              <AppText variant="h3" align="center" style={{ marginTop: 6, color: theme.colors.success }}>{amount}</AppText>
            ) : null}
            <AppText variant="body" color="secondary" align="center" style={{ marginTop: 10, maxWidth: 320 }}>
              {config[phase].body}
            </AppText>
            {PAYMENTS_PREVIEW ? (
              <AppText variant="caption" color="tertiary" align="center" style={{ marginTop: 12 }}>
                Preview · no real payment was made
              </AppText>
            ) : null}
          </>
        )}
      </View>

      {!busy ? (
        <View style={styles.actions}>
          {phase === 'succeeded' ? (
            <>
              <PrimaryButton label={t('payment.viewBooking')} fullWidth onPress={goToBooking} />
              <SecondaryButton label={t('payment.done')} fullWidth onPress={() => router.replace('/(tabs)/appointments' as never)} />
            </>
          ) : phase === 'failed' ? (
            <>
              <PrimaryButton label={t('payment.tryAgain')} fullWidth onPress={pay} />
              <SecondaryButton label={t('payment.payAtClinic')} fullWidth onPress={goToBooking} />
            </>
          ) : phase === 'pending' ? (
            <>
              <PrimaryButton label={t('payment.checkAgain')} fullWidth onPress={poll} />
              <SecondaryButton label={t('payment.viewBooking')} fullWidth onPress={goToBooking} />
            </>
          ) : (
            <PrimaryButton label={t('payment.viewBooking')} fullWidth onPress={goToBooking} />
          )}
        </View>
      ) : null}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  iconWrap: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  pawOnSpinner: { position: 'absolute' },
  actions: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
});
