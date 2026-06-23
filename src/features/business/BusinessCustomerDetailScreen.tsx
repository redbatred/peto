import React from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format } from 'date-fns';
import { Feather } from '@expo/vector-icons';
import { FontAwesome5 } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { useBusinessCustomers } from './hooks/useBusinessCustomers';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useStartBusinessConversation, useBusinessReport } from '@/features/chat/hooks';
import { useDialog } from '@/components/feedback/DialogProvider';
import type { ReportReason } from '@/types';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge, type BadgeTone } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { BusinessHeader } from './components/BusinessHeader';
import { BusinessStatCard } from './components/BusinessStatCard';
import type { BusinessCustomer, BusinessBooking, CustomerStatus } from '@/types';

// ── Constants ──────────────────────────────────────────────────────────────────

const H_PAD      = 20;
const VIP_GOLD   = '#F59E0B';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

const STATUS_BADGE: Record<string, { labelKey: string; tone: BadgeTone }> = {
  upcoming:  { labelKey: 'business.statusUpcoming',  tone: 'primary' },
  completed: { labelKey: 'business.statusCompleted', tone: 'success' },
  canceled:  { labelKey: 'business.statusCancelled', tone: 'danger'  },
  no_show:   { labelKey: 'business.statusNoShow',    tone: 'warning' },
};

const SERVICE_ICON: Record<string, FeatherName> = {
  consultation:    'activity',
  vaccination:     'shield',
  surgery:         'activity',
  dental:          'smile',
  'grooming-full': 'scissors',
  'grooming-bath': 'scissors',
  'nail-trim':     'scissors',
  other:           'list',
};

// ── Helpers ────────────────────────────────────────────────────────────────────

function customerInitials(name: string): string {
  return name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

type TFn = ReturnType<typeof useTranslation>['t'];

function petDescriptor(c: BusinessCustomer, t: TFn): string {
  if (c.pets.length === 0) return t('business.customersNoPets');
  if (c.pets.length >= 3)  return t('business.customersMultiPetParent');
  const sp = c.pets[0].species;
  return t('business.customersSpeciesParent', { species: sp.charAt(0).toUpperCase() + sp.slice(1) });
}

function formatSpend(cents: number): string {
  const v = cents / 100;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return v.toFixed(0);
}

// ── Screen ─────────────────────────────────────────────────────────────────────

export const BusinessCustomerDetailScreen: React.FC = () => {
  const { t }    = useTranslation();
  const { id }   = useLocalSearchParams<{ id: string }>();
  const theme    = useTheme();
  const router   = useRouter();

  const { customers, isLoading: loadingCustomers } = useBusinessCustomers();
  const { bookings,  isLoading: loadingBookings  } = useBusinessBookings();
  const { mutate: startConversation } = useStartBusinessConversation();
  const { mutate: report } = useBusinessReport();
  const dialog = useDialog();

  const handleReportCustomer = async () => {
    const submit = (reason: ReportReason) =>
      report(
        { targetType: 'user', targetId: id, reason },
        {
          onSuccess: () =>
            void dialog.alert({
              title: t('business.reportSubmittedTitle'),
              message: t('business.reportSubmittedMessage'),
              tone: 'success',
            }),
        },
      );
    const choice = await dialog.choose({
      title: t('business.customerDetailReportTitle'),
      message: t('business.customerDetailReportMessage'),
      options: [
        { label: t('business.reportReasonHarassment'), value: 'harassment' },
        { label: t('business.reportReasonInappropriate'), value: 'inappropriate' },
        { label: t('business.reportReasonSpam'), value: 'spam' },
      ],
    });
    if (choice === 'harassment') submit('harassment');
    else if (choice === 'inappropriate') submit('inappropriate');
    else if (choice === 'spam') submit('spam');
  };

  const customer: BusinessCustomer | undefined = customers.find((c) => c.id === id);

  const customerBookings: BusinessBooking[] = bookings
    .filter((b) => b.pet.owner.id === id)
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());

  if (loadingCustomers || loadingBookings) {
    return (
      <ScreenContainer padded={false}>
        <BusinessHeader title={t('business.customerDetailTitle')} backMode onLeftPress={() => goBack(router)} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (!customer) return null;

  // ── Derived stats ────────────────────────────────────────────────────────────
  const totalSpentCents = customerBookings
    .filter((b) => b.status === 'completed')
    .reduce((sum, b) => sum + b.service.priceCents, 0);

  const lastVisitLabel = customer.lastBooking
    ? format(new Date(customer.lastBooking), 'MMM d')
    : '-';

  const nextVisitLabel = customer.nextBookingAt
    ? format(new Date(customer.nextBookingAt), 'MMM d')
    : t('business.customerDetailNone');

  const STATS: Array<{ icon: FeatherName; toneColor: string; value: string; label: string }> = [
    { icon: 'calendar',    toneColor: theme.colors.primary, value: String(customer.totalBookings), label: t('business.customerDetailStatBookings')   },
    { icon: 'dollar-sign', toneColor: theme.colors.success, value: formatSpend(totalSpentCents),   label: t('business.customerDetailStatTotalSpent') },
    { icon: 'clock',       toneColor: theme.colors.primary, value: lastVisitLabel,                 label: t('business.customerDetailStatLastVisit')  },
    { icon: 'arrow-right', toneColor: customer.nextBookingAt ? theme.colors.warning : theme.colors.textSecondary, value: nextVisitLabel, label: t('business.customerDetailStatNextVisit') },
  ];

  const petVisitCount = (petId: string) =>
    customerBookings.filter((b) => b.pet.id === petId).length;

  // ── Status badge overlay ──────────────────────────────────────────────────────
  const statusBadgeOverlay = (status: CustomerStatus) => {
    if (status === 'vip') {
      return (
        <View style={[styles.statusDot, { backgroundColor: VIP_GOLD }]}>
          <FontAwesome5 name="crown" size={10} color="white" />
        </View>
      );
    }
    if (status === 'new') {
      return (
        <View style={[styles.statusDot, { backgroundColor: theme.colors.success }]}>
          <Feather name="star" size={10} color="white" />
        </View>
      );
    }
    if (status === 'inactive') {
      return (
        <View style={[styles.statusDot, { backgroundColor: theme.colors.border }]}>
          <Feather name="minus" size={10} color="white" />
        </View>
      );
    }
    return (
      <View style={[styles.statusDot, { backgroundColor: theme.colors.primary }]}>
        <Feather name="check" size={10} color="white" />
      </View>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <ScreenContainer padded={false}>
      <BusinessHeader title={t('business.customerDetailTitle')} backMode onLeftPress={() => goBack(router)} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >

        {/* ── Customer Hero Card ─────────────────────────────────────────── */}
        <Card style={{ marginHorizontal: H_PAD, marginBottom: theme.spacing.md }}>
          <View style={styles.heroRow}>
            <View style={styles.avatarWrap}>
              <View style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}>
                <AppText variant="h2" color="brand" style={{ includeFontPadding: false, textAlign: 'center' }}>{customerInitials(customer.fullName)}</AppText>
              </View>
              {statusBadgeOverlay(customer.status)}
            </View>

            <View style={styles.heroInfo}>
              <View style={styles.heroNameRow}>
                <AppText variant="h2" numberOfLines={1} style={{ flexShrink: 1 }}>{customer.fullName}</AppText>
                <Feather
                  name="check-circle"
                  size={14}
                  color={theme.colors.primary}
                  style={{ marginLeft: 4 }}
                />
              </View>

              <AppText variant="bodySm" color="secondary" numberOfLines={1}>{petDescriptor(customer, t)}</AppText>

              <AppText variant="caption" color="secondary" numberOfLines={1}>
                {t('business.customerDetailSince', { date: format(new Date(customer.firstBookingAt), 'MMMM yyyy') })}
              </AppText>

              <View style={[styles.loyaltyPill, { backgroundColor: `${VIP_GOLD}18` }]}>
                <Feather name="star" size={12} color={VIP_GOLD} />
                <AppText
                  variant="caption"
                  numberOfLines={1}
                  style={{ color: VIP_GOLD, marginLeft: 4, fontWeight: '700', flexShrink: 1 }}
                >
                  {t('business.customerDetailPts', { count: customer.loyaltyPoints })}
                </AppText>
              </View>
            </View>
          </View>
        </Card>

        {/* ── Stats Row ─────────────────────────────────────────────────── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: H_PAD,
            gap: 10,
            paddingBottom: 4,
            marginBottom: theme.spacing.lg,
            alignItems: 'flex-start',
          }}
        >
          {STATS.map((s) => (
            <BusinessStatCard key={s.label} icon={s.icon} color={s.toneColor} value={s.value} label={s.label} width={150} />
          ))}
        </ScrollView>

        {/* ── Contact Action Bar ────────────────────────────────────────── */}
        <View style={styles.contactBar}>
          <View style={{ flex: 1 }}>
            <PrimaryButton
              label={t('business.customerDetailMessage')}
              fullWidth
              onPress={() => startConversation(customer.id, {
                onSuccess: ({ id }) => router.push(`/business-chat/${id}` as any),
              })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton
              label={t('business.customerDetailEmail')}
              fullWidth
              onPress={() => Linking.openURL(`mailto:${customer.email}`)}
            />
          </View>
        </View>

        {/* ── Pets Section ─────────────────────────────────────────────── */}
        {customer.pets.length > 0 && (
          <>
            <AppText
              variant="caption"
              color="secondary"
              style={styles.sectionHeader}
            >
              {t('business.customerDetailPetsSection')}
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                paddingHorizontal: H_PAD,
                gap: 10,
                marginBottom: theme.spacing.lg,
              }}
            >
              {customer.pets.map((pet) => (
                <Card key={pet.id} style={styles.petCard}>
                  {pet.photoUrl ? (
                    <Image source={{ uri: pet.photoUrl }} style={styles.petAvatarImg} />
                  ) : (
                    <View style={[styles.petAvatar, { backgroundColor: theme.colors.primarySoft }]}>
                      <FontAwesome5 name="paw" size={20} color={theme.colors.primary} />
                    </View>
                  )}
                  <AppText variant="h4" numberOfLines={1} style={{ textAlign: 'center' }}>{pet.name}</AppText>
                  <AppText variant="caption" color="secondary" numberOfLines={1} style={{ textTransform: 'capitalize' }}>
                    {pet.species}
                  </AppText>
                  <AppText variant="caption" color="secondary" numberOfLines={1}>
                    {t('business.customerDetailVisits', { count: petVisitCount(pet.id) })}
                  </AppText>
                </Card>
              ))}
            </ScrollView>
          </>
        )}

        {/* ── Booking History Section ───────────────────────────────────── */}
        <View style={styles.historyHeader}>
          <AppText variant="caption" color="secondary" style={{ letterSpacing: 1 }}>{t('business.customerDetailHistorySection')}</AppText>
          <AppText variant="caption" color="brand">{t('business.customerDetailTotalCount', { count: customerBookings.length })}</AppText>
        </View>

        {customerBookings.length === 0 ? (
          <EmptyState
            title={t('business.customerDetailNoBookingsTitle')}
            description={t('business.customerDetailNoBookingsDescription')}
          />
        ) : (
          <View style={{ paddingHorizontal: H_PAD, gap: 10 }}>
            {customerBookings.map((b) => {
              const badge = STATUS_BADGE[b.status] ?? { labelKey: '', tone: 'neutral' as BadgeTone };
              const badgeLabel = badge.labelKey ? t(badge.labelKey) : b.status;
              const iconName: FeatherName = SERVICE_ICON[b.service.category] ?? 'list';
              return (
                <Card
                  key={b.id}
                  onPress={() => router.push(`/(business)/booking/${b.id}` as any)}
                >
                  <View style={styles.bookingCard}>
                    <View style={styles.bookingIconBox}>
                      <Feather name={iconName} size={20} color={theme.colors.primary} />
                    </View>

                    <View style={styles.bookingInfo}>
                      <AppText variant="h4" numberOfLines={1}>{b.service.name}</AppText>
                      <AppText variant="caption" color="secondary" numberOfLines={1}>
                        {b.pet.name} · {format(new Date(b.startsAt), 'dd MMM yyyy')}
                      </AppText>
                      <AppText variant="caption" color="secondary" numberOfLines={1}>
                        {b.service.currency} {(b.service.priceCents / 100).toFixed(0)}
                      </AppText>
                    </View>

                    <View style={styles.bookingRight}>
                      <Badge label={badgeLabel} tone={badge.tone} />
                      <Feather name="chevron-right" size={14} color={theme.colors.textSecondary} />
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={handleReportCustomer}
          style={styles.reportCustomer}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('business.customerDetailReportCustomer')}
        >
          <Feather name="flag" size={14} color={theme.colors.textTertiary} />
          <AppText variant="caption" color="tertiary">{t('business.customerDetailReportCustomer')}</AppText>
        </Pressable>
      </ScrollView>
    </ScreenContainer>
  );
};

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  reportCustomer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 18,
    marginTop: 4,
  },
  // Hero
  heroRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  avatarWrap:   { position: 'relative' },
  avatar:       { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  statusDot: {
    position: 'absolute', bottom: -2, right: -2,
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'white',
  },
  heroInfo:     { flex: 1, gap: 4 },
  heroNameRow:  { flexDirection: 'row', alignItems: 'center' },
  loyaltyPill: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 999, alignSelf: 'flex-start',
  },
  // Stats
  statCard:     { width: 110, paddingVertical: 14, paddingHorizontal: 12 },
  statIconBox:  { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  // Contact
  contactBar:   { flexDirection: 'row', gap: 10, marginHorizontal: H_PAD, marginBottom: 16 },
  // Pets
  sectionHeader: { letterSpacing: 1, marginBottom: 8, marginHorizontal: H_PAD },
  petCard:      { width: 100, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', gap: 4 },
  petAvatar:    { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  petAvatarImg: { width: 40, height: 40, borderRadius: 20, marginBottom: 4 },
  // History
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: H_PAD, marginBottom: 8 },
  bookingCard:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bookingIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bookingInfo:  { flex: 1, gap: 2 },
  bookingRight: { alignItems: 'flex-end', gap: 4 },
});
