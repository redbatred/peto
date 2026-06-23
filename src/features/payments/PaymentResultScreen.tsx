import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, StyleSheet, TextInput, View } from 'react-native';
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
  holdBookingPayment,
  type BookingPaymentInfo,
  type CardInput,
} from '@/lib/payments';

type Phase = 'loading' | 'form' | 'processing' | 'held' | 'captured' | 'released' | 'failed' | 'unavailable';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const onlyDigits = (s: string) => s.replace(/\D/g, '');
const groupCard = (s: string) => onlyDigits(s).slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const groupExpiry = (s: string) => {
  const d = onlyDigits(s).slice(0, 4);
  return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

function cardIsValid(card: CardInput): boolean {
  const num = onlyDigits(card.number);
  const exp = onlyDigits(card.expiry);
  const mm = Number(exp.slice(0, 2));
  return num.length >= 13 && num.length <= 19 && exp.length === 4 && mm >= 1 && mm <= 12 && card.cvc.length >= 3;
}

interface Props {
  appointmentId: string;
  autoStart: boolean;
}

export const PaymentResultScreen: React.FC<Props> = ({ appointmentId }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState<BookingPaymentInfo | null>(null);
  const [card, setCard] = useState<CardInput>({ number: '', expiry: '', cvc: '' });
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const goToBooking = () => router.replace(`/appointment/${appointmentId}` as never);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      let current: BookingPaymentInfo | null = null;
      try { current = await fetchBookingPaymentInfo(appointmentId); setInfo(current); } catch { /* ignore */ }
      if (current?.status === 'captured') return setPhase('captured');
      if (current?.status === 'held') return setPhase('held');
      if (current && !current.enabled && !PAYMENTS_PREVIEW) return setPhase('unavailable');
      setPhase('form');
    })();
  }, [appointmentId]);

  const submit = async () => {
    if (!cardIsValid(card)) { setError(t('payment.cardError')); return; }
    Keyboard.dismiss();
    setError(null);
    setPhase('processing');
    if (PAYMENTS_PREVIEW) {
      await delay(1700);
      setPhase(info?.bookingConfirmed ? 'captured' : 'held');
      return;
    }
    try {
      const status = await holdBookingPayment(appointmentId, card);
      setPhase(
        status === 'captured' ? 'captured'
          : status === 'held' ? 'held'
            : status === 'released' ? 'released'
              : 'failed',
      );
    } catch {
      setError(t('payment.cardError'));
      setPhase('form');
    }
  };

  const amount = info ? formatMoney(info.amountCents, info.currency) : '';
  const willHold = info ? !info.bookingConfirmed : true; // pending -> hold, confirmed -> charge

  // ── Card form ───────────────────────────────────────────────────────────────
  if (phase === 'form') {
    return (
      <ScreenContainer keyboardAvoiding>
        <View style={styles.formWrap}>
          <AppText variant="h2">{t('payment.cardTitle')}</AppText>
          <AppText variant="body" color="secondary" style={{ marginTop: 6, marginBottom: 18 }}>
            {willHold ? t('payment.cardHoldNote') : t('payment.cardChargeNote')}
          </AppText>

          <AppText variant="label" color="secondary" style={styles.fieldLabel}>{t('payment.fieldNumber')}</AppText>
          <View style={[styles.field, { borderColor: theme.colors.border, backgroundColor: theme.colors.card }]}>
            <Feather name="credit-card" size={18} color={theme.colors.textSecondary} />
            <TextInput
              style={[styles.input, { color: theme.colors.textPrimary }]}
              value={card.number}
              onChangeText={(v) => setCard((c) => ({ ...c, number: groupCard(v) }))}
              keyboardType="number-pad"
              placeholder="4970 1059 1923 4609"
              placeholderTextColor={theme.colors.textTertiary}
              maxLength={23}
            />
          </View>

          <View style={styles.fieldRow}>
            <View style={{ flex: 1 }}>
              <AppText variant="label" color="secondary" style={styles.fieldLabel}>{t('payment.fieldExpiry')}</AppText>
              <View style={[styles.field, { borderColor: theme.colors.border, backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.textPrimary }]}
                  value={card.expiry}
                  onChangeText={(v) => setCard((c) => ({ ...c, expiry: groupExpiry(v) }))}
                  keyboardType="number-pad"
                  placeholder="12/30"
                  placeholderTextColor={theme.colors.textTertiary}
                  maxLength={5}
                />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="label" color="secondary" style={styles.fieldLabel}>{t('payment.fieldCvc')}</AppText>
              <View style={[styles.field, { borderColor: theme.colors.border, backgroundColor: theme.colors.card }]}>
                <TextInput
                  style={[styles.input, { color: theme.colors.textPrimary }]}
                  value={card.cvc}
                  onChangeText={(v) => setCard((c) => ({ ...c, cvc: onlyDigits(v).slice(0, 4) }))}
                  keyboardType="number-pad"
                  placeholder="123"
                  placeholderTextColor={theme.colors.textTertiary}
                  maxLength={4}
                  secureTextEntry
                />
              </View>
            </View>
          </View>

          {error ? <AppText variant="caption" color="danger" style={{ marginTop: 10 }}>{error}</AppText> : null}

          <View style={{ flex: 1 }} />
          <PrimaryButton
            label={(willHold ? t('payment.holdAmount', { amount }) : t('payment.payAmount', { amount }))}
            fullWidth
            onPress={submit}
            leftIcon={<Feather name="lock" size={16} color="#fff" />}
          />
          <AppText variant="caption" color="tertiary" align="center" style={{ marginTop: 8 }}>
            {t('payment.securedByMangopay')}
            {PAYMENTS_PREVIEW ? '  ·  Preview, no real charge' : ''}
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  // ── Processing / loading ────────────────────────────────────────────────────
  if (phase === 'loading' || phase === 'processing') {
    return (
      <ScreenContainer>
        <View style={styles.center}>
          <View style={styles.spinnerWrap}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <PawPrintIcon size={22} color={theme.colors.primary} weight="fill" style={styles.pawOnSpinner} />
          </View>
          <AppText variant="h3" align="center" style={{ marginTop: 20 }}>
            {phase === 'loading' ? '' : t('payment.confirmingTitle')}
          </AppText>
          {phase === 'processing' ? (
            <AppText variant="body" color="secondary" align="center" style={{ marginTop: 8 }}>{t('payment.confirmingBody')}</AppText>
          ) : null}
        </View>
      </ScreenContainer>
    );
  }

  // ── Result ──────────────────────────────────────────────────────────────────
  const result: Record<'held' | 'captured' | 'released' | 'failed' | 'unavailable', {
    icon: React.ComponentProps<typeof Feather>['name']; color: string; title: string; body: string;
  }> = {
    captured:    { icon: 'check-circle', color: theme.colors.success, title: t('payment.successTitle'), body: t('payment.successBody') },
    held:        { icon: 'shield',       color: theme.colors.primary, title: t('payment.heldTitle'),    body: t('payment.heldBody', { amount }) },
    released:    { icon: 'rotate-ccw',   color: theme.colors.textSecondary, title: t('payment.releasedTitle'), body: t('payment.releasedBody') },
    failed:      { icon: 'x-circle',     color: theme.colors.danger,  title: t('payment.failedTitle'),  body: t('payment.failedBody') },
    unavailable: { icon: 'info',         color: theme.colors.textSecondary, title: t('payment.unavailableTitle'), body: t('payment.unavailableBody') },
  };
  const r = result[phase];

  return (
    <ScreenContainer>
      <View style={styles.center}>
        <Feather name={r.icon} size={64} color={r.color} />
        <AppText variant="h2" align="center" style={{ marginTop: 18 }}>{r.title}</AppText>
        {phase === 'captured' && amount ? (
          <AppText variant="h3" align="center" style={{ marginTop: 6, color: theme.colors.success }}>{amount}</AppText>
        ) : null}
        <AppText variant="body" color="secondary" align="center" style={{ marginTop: 10, maxWidth: 330 }}>{r.body}</AppText>
        {PAYMENTS_PREVIEW ? (
          <AppText variant="caption" color="tertiary" align="center" style={{ marginTop: 12 }}>Preview · no real payment was made</AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        {phase === 'failed' ? (
          <>
            <PrimaryButton label={t('payment.tryAgain')} fullWidth onPress={() => { setPhase('form'); }} />
            <SecondaryButton label={t('payment.payAtClinic')} fullWidth onPress={goToBooking} />
          </>
        ) : (
          <PrimaryButton label={t('payment.viewBooking')} fullWidth onPress={goToBooking} />
        )}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  formWrap: { flex: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  fieldLabel: { marginBottom: 6, marginTop: 14 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, height: 52 },
  input: { flex: 1, fontSize: 16, paddingVertical: 0 },
  fieldRow: { flexDirection: 'row', gap: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  spinnerWrap: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center' },
  pawOnSpinner: { position: 'absolute' },
  actions: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
});
