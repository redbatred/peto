import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter, type Href } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { formatMoney } from '@/utils/money';
import { PAYMENTS_PREVIEW } from '@/lib/config';
import { fetchBookingPaymentInfo } from '@/lib/payments';

/**
 * In-app payment call-to-action for an appointment. Renders a "paid" chip when
 * the booking is already paid, a pay-now card when it's payable, and nothing
 * otherwise (so it's invisible unless Mangopay is live + the booking qualifies).
 */
export const BookingPayCta: React.FC<{ appointmentId: string }> = ({ appointmentId }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();

  const { data } = useQuery({
    queryKey: ['booking-payment', appointmentId],
    queryFn: () => fetchBookingPaymentInfo(appointmentId),
    staleTime: 30_000,
  });

  if (!data || (!data.enabled && !PAYMENTS_PREVIEW)) return null;

  if (data.status === 'captured') {
    return (
      <View style={[styles.paidPill, { backgroundColor: theme.colors.success + '1A' }]}>
        <Feather name="check-circle" size={16} color={theme.colors.success} />
        <AppText variant="bodySm" style={{ color: theme.colors.success, fontWeight: '700' }}>
          {t('payment.paidLabel', { amount: formatMoney(data.amountCents, data.currency) })}
        </AppText>
      </View>
    );
  }

  if (data.status === 'held') {
    return (
      <View style={[styles.paidPill, { backgroundColor: theme.colors.primary + '1A' }]}>
        <Feather name="shield" size={16} color={theme.colors.primary} />
        <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '700' }}>
          {t('payment.heldLabel', { amount: formatMoney(data.amountCents, data.currency) })}
        </AppText>
      </View>
    );
  }

  // Offer pay-by-card on the detail only for a CONFIRMED, not-yet-paid booking:
  // the customer chose pay-at-clinic and can switch to card before the visit.
  // (Card chosen at booking already holds it -> a chip above; a still-pending
  // request shows nothing here until the clinic accepts it.)
  if (!data.bookingConfirmed) return null;
  if (!data.payable && !PAYMENTS_PREVIEW) return null;

  return (
    <Card elevated style={{ backgroundColor: theme.colors.primarySoft }}>
      <AppText variant="label" color="secondary">{t('payment.payCardTitle')}</AppText>
      <AppText variant="h2" style={{ marginTop: 4, color: theme.colors.primary }}>
        {formatMoney(data.amountCents, data.currency)}
      </AppText>
      <AppText variant="caption" color="secondary" style={{ marginTop: 4, marginBottom: 14 }}>
        {t('payment.payCardSubtitle')}
      </AppText>
      <PrimaryButton
        label={t('payment.payNow')}
        leftIcon={<Feather name="credit-card" size={18} color="#fff" />}
        fullWidth
        onPress={() => router.push(`/payment-result/${appointmentId}?start=1` as Href)}
      />
      <AppText variant="caption" color="tertiary" style={{ marginTop: 8, textAlign: 'center' }}>
        {t('payment.securedByMangopay')}
      </AppText>
    </Card>
  );
};

const styles = StyleSheet.create({
  paidPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
});
