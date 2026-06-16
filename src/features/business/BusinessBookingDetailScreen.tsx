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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  differenceInMinutes,
  differenceInMonths,
  differenceInYears,
  format,
} from 'date-fns';
import { Feather } from '@expo/vector-icons';
import { FontAwesome5 } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { useBusinessBookings } from './hooks/useBusinessBookings';
import { useUpdateBookingStatus } from './hooks/useUpdateBookingStatus';
import { useRescheduleBooking } from './hooks/useRescheduleBooking';
import { useBookingEvents } from './hooks/useBookingEvents';
import { useStartBusinessConversation } from '@/features/chat/hooks';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LoadingState } from '@/components/feedback/LoadingState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { BusinessHeader } from './components/BusinessHeader';
import { RescheduleModal } from '@/features/appointments/components/RescheduleModal';
import { STATUS_META } from '@/features/appointments/status';
import type { AppointmentStatus, AppointmentEventType } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

const H_PAD = 20;

type FeatherName = React.ComponentProps<typeof Feather>['name'];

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

// Real timeline: icon + i18n label for each event type.
const EVENT_META: Record<AppointmentEventType, { icon: FeatherName; labelKey: string }> = {
  created:     { icon: 'calendar',    labelKey: 'business.eventCreated'     },
  confirmed:   { icon: 'check',       labelKey: 'business.eventConfirmed'   },
  rescheduled: { icon: 'clock',       labelKey: 'business.eventRescheduled' },
  completed:   { icon: 'check-circle',labelKey: 'business.eventCompleted'   },
  no_show:     { icon: 'user-x',      labelKey: 'business.eventNoShow'      },
  canceled:    { icon: 'x-circle',    labelKey: 'business.eventCanceled'    },
  expired:     { icon: 'slash',       labelKey: 'business.eventExpired'     },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function petAge(birthDate: string | undefined, ageUnknownLabel: string): string {
  if (!birthDate) return ageUnknownLabel;
  const years = differenceInYears(new Date(), new Date(birthDate));
  if (years >= 1) return `${years} yr${years !== 1 ? 's' : ''}`;
  const months = differenceInMonths(new Date(), new Date(birthDate));
  return `${months} mo`;
}

function durationLabel(mins: number): string {
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h} hr ${m} min` : `${h} hr`;
}

function ownerInitials(name: string): string {
  return name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const BusinessBookingDetailScreen: React.FC = () => {
  const { t }     = useTranslation();
  const { id }    = useLocalSearchParams<{ id: string }>();
  const theme     = useTheme();
  const router    = useRouter();
  const dialog    = useDialog();
  const insets    = useSafeAreaInsets();

  // The sticky action bar varies in height by status (1-3 button rows). Measure
  // it so the scroll content reserves exactly enough space and is never covered.
  const [barHeight, setBarHeight] = React.useState(200);

  const { bookings, isLoading } = useBusinessBookings();
  const { updateStatus, isPending } = useUpdateBookingStatus();
  const { reschedule, isPending: rescheduling, error: rescheduleError } = useRescheduleBooking();
  const { events } = useBookingEvents(id);
  const { mutate: startConversation } = useStartBusinessConversation();

  const [showReschedule, setShowReschedule] = React.useState(false);
  const [, setRescheduleDate] = React.useState<Date | undefined>(undefined);

  const booking = bookings.find((b) => b.id === id);

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <BusinessHeader title={t('business.bookingDetailTitle')} backMode onLeftPress={() => goBack(router)} />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (!booking) return null;

  const statusMeta = STATUS_META[booking.status];
  const badgeLabel = statusMeta ? t(statusMeta.businessKey) : booking.status;
  const badgeTone  = statusMeta?.tone ?? 'neutral';
  const durationMins = differenceInMinutes(new Date(booking.endsAt), new Date(booking.startsAt));
  const serviceIcon  = SERVICE_ICON[booking.service.category] ?? 'list';

  const handleStatus = async (status: AppointmentStatus, reason?: string) => {
    const messages: Record<string, string> = {
      confirmed: t('business.bookingDetailConfirmAccept'),
      completed: t('business.bookingDetailConfirmCompleted'),
      no_show:   t('business.bookingDetailConfirmNoShow'),
      canceled:  reason === 'declined'
        ? t('business.bookingDetailConfirmDecline')
        : t('business.bookingDetailConfirmCancel'),
    };
    const destructive = status === 'canceled' || status === 'no_show';
    if (await dialog.confirm({
      title: t('common.confirm'),
      message: messages[status] ?? t('business.bookingDetailConfirmStatus'),
      confirmLabel: t('common.yes'),
      cancelLabel: t('common.no'),
      tone: destructive ? 'danger' : 'primary',
    })) {
      updateStatus({ id: booking.id, status, reason });
    }
  };

  const handleConfirmReschedule = (startsAtIso: string) => {
    reschedule({ id: booking.id, startsAt: startsAtIso }, { onSuccess: () => setShowReschedule(false) });
  };

  return (
    <ScreenContainer padded={false} bottomSafe={false}>
      <BusinessHeader
        title={t('business.bookingDetailTitle')}
        backMode
        onLeftPress={() => goBack(router)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: barHeight + 16 }}
      >

        {/* ── Status strip ──────────────────────────────────────────────── */}
        <View style={styles.statusStrip}>
          <Badge label={badgeLabel} tone={badgeTone} />
        </View>

        {/* ── Pet Hero Card ──────────────────────────────────────────────── */}
        <Card style={styles.card}>
          <View style={styles.petHeroRow}>
            <View style={[styles.petAvatar, { backgroundColor: theme.colors.primarySoft }]}>
              {booking.pet.photoUrl ? (
                <Image source={{ uri: booking.pet.photoUrl }} style={styles.petAvatarImg} />
              ) : (
                <FontAwesome5 name="paw" size={32} color={theme.colors.primary} />
              )}
            </View>

            <View style={styles.petInfoCol}>
              <View style={styles.petNameRow}>
                <AppText variant="h2">{booking.pet.name}</AppText>
                <Feather
                  name="check-circle"
                  size={14}
                  color={theme.colors.primary}
                  style={{ marginLeft: 4 }}
                />
              </View>
              <AppText variant="bodySm" color="secondary" style={{ textTransform: 'capitalize' }}>
                {booking.pet.species}
                {booking.pet.breed ? ` · ${booking.pet.breed}` : ` · ${t('business.bookingDetailMixedBreed')}`}
              </AppText>
              <View style={styles.ageRow}>
                <Feather name="calendar" size={12} color={theme.colors.textSecondary} />
                <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
                  {petAge(booking.pet.birthDate ?? undefined, t('business.bookingDetailAgeUnknown'))}
                </AppText>
              </View>
            </View>
          </View>
        </Card>

        {/* ── Owner Contact Card ─────────────────────────────────────────── */}
        <Card style={styles.card}>
          <View style={styles.ownerRow}>
            <View style={[styles.ownerInitials, { backgroundColor: theme.colors.secondarySoft }]}>
              <AppText variant="h4" color="brand">
                {ownerInitials(booking.pet.owner.fullName)}
              </AppText>
            </View>

            <View style={styles.ownerInfo}>
              <AppText variant="h4">{booking.pet.owner.fullName}</AppText>
              <AppText variant="caption" color="secondary">{booking.pet.owner.email}</AppText>
            </View>

            <View style={styles.ownerBtns}>
              <Pressable
                onPress={() => startConversation(booking.pet.owner.id, {
                  onSuccess: ({ id }) => router.push(`/business-chat/${id}` as any),
                })}
                style={[styles.contactBtn, { borderColor: theme.colors.border }]}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('business.bookingDetailMessageCustomer')}
              >
                <Feather name="message-circle" size={14} color={theme.colors.primary} />
              </Pressable>
              <Pressable
                onPress={() =>
                  booking.pet.owner.phone
                    ? Linking.openURL(`tel:${booking.pet.owner.phone}`)
                    : undefined
                }
                style={[
                  styles.contactBtn,
                  { borderColor: theme.colors.border },
                  !booking.pet.owner.phone && { opacity: 0.35 },
                ]}
                hitSlop={6}
              >
                <Feather name="phone" size={14} color={theme.colors.primary} />
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL(`mailto:${booking.pet.owner.email}`)}
                style={[styles.contactBtn, { borderColor: theme.colors.border }]}
                hitSlop={6}
              >
                <Feather name="mail" size={14} color={theme.colors.primary} />
              </Pressable>
            </View>
          </View>
        </Card>

        {/* ── Booking Info Card ──────────────────────────────────────────── */}
        <Card style={styles.card}>
          {/* Row 1: Service */}
          <View style={styles.infoRow}>
            <View style={styles.iconBox}>
              <Feather name={serviceIcon} size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <AppText variant="h4">{booking.service.name}</AppText>
              <AppText variant="caption" color="secondary">
                {booking.service.durationMin} min · {booking.service.currency}{' '}
                {(booking.service.priceCents / 100).toFixed(0)}
              </AppText>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

          {/* Row 2: Date & Time */}
          <View style={styles.infoRow}>
            <View style={styles.iconBox}>
              <Feather name="calendar" size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.infoTextCol}>
              <AppText variant="h4">
                {format(new Date(booking.startsAt), 'EEEE, d MMMM yyyy')}
              </AppText>
              <View style={styles.timeRow}>
                <AppText variant="bodySm" color="secondary">
                  {format(new Date(booking.startsAt), 'HH:mm')} -{' '}
                  {format(new Date(booking.endsAt), 'HH:mm')}
                </AppText>
                <View style={[styles.durationChip, { backgroundColor: theme.colors.primarySoft }]}>
                  <AppText variant="caption" color="brand">
                    {durationLabel(durationMins)}
                  </AppText>
                </View>
              </View>
            </View>
          </View>
        </Card>

        {/* ── Notes Card ────────────────────────────────────────────────── */}
        {booking.notes ? (
          <Card style={styles.card}>
            <View style={styles.notesRow}>
              <Feather name="file-text" size={16} color={theme.colors.primary} />
              <AppText variant="caption" color="secondary" style={{ marginLeft: 6 }}>{t('business.bookingDetailNotes')}</AppText>
            </View>
            <AppText variant="body">{booking.notes}</AppText>
          </Card>
        ) : null}

        {/* ── Status Timeline Card (real event history) ──────────────────── */}
        {events.length > 0 ? (
          <Card style={styles.card}>
            <AppText variant="caption" color="secondary" style={{ marginBottom: 12 }}>
              {t('business.bookingDetailTimeline')}
            </AppText>
            {events.map((ev, idx) => {
              const meta = EVENT_META[ev.type] ?? { icon: 'circle' as FeatherName, labelKey: '' };
              const last = idx === events.length - 1;
              return (
                <View key={ev.id} style={styles.eventRow}>
                  <View style={styles.eventRail}>
                    <View style={[styles.eventDot, { backgroundColor: theme.colors.primary }]}>
                      <Feather name={meta.icon} size={11} color="white" />
                    </View>
                    {!last && <View style={[styles.eventLine, { backgroundColor: theme.colors.border }]} />}
                  </View>
                  <View style={styles.eventBody}>
                    <AppText variant="bodySm" style={{ fontWeight: '600' }}>
                      {meta.labelKey ? t(meta.labelKey) : ev.type}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {format(new Date(ev.createdAt), 'd MMM yyyy, HH:mm')}
                    </AppText>
                  </View>
                </View>
              );
            })}
          </Card>
        ) : null}
      </ScrollView>

      {/* ── Sticky Action Bar ─────────────────────────────────────────────── */}
      <View
        onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
        style={[
          styles.actionBar,
          {
            backgroundColor: theme.colors.background,
            borderTopColor: theme.colors.border,
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        {booking.status === 'pending' ? (
          <>
            <PrimaryButton
              label={t('business.bookingDetailAccept')}
              fullWidth
              loading={isPending}
              onPress={() => handleStatus('confirmed')}
            />
            <View style={styles.actionRow}>
              <SecondaryButton
                label={t('business.bookingDetailDecline')}
                style={{ flex: 1 }}
                onPress={() => handleStatus('canceled', 'declined')}
              />
              <SecondaryButton
                label={t('business.bookingDetailReschedule')}
                style={{ flex: 1 }}
                onPress={() => setShowReschedule(true)}
              />
            </View>
          </>
        ) : booking.status === 'confirmed' ? (
          <>
            <PrimaryButton
              label={t('business.bookingDetailMarkCompleted')}
              fullWidth
              loading={isPending}
              onPress={() => handleStatus('completed')}
            />
            <View style={styles.actionRow}>
              <SecondaryButton
                label={t('business.bookingDetailNoShowBtn')}
                style={{ flex: 1 }}
                onPress={() => handleStatus('no_show')}
              />
              <SecondaryButton
                label={t('business.bookingDetailReschedule')}
                style={{ flex: 1 }}
                onPress={() => setShowReschedule(true)}
              />
            </View>
            <SecondaryButton
              label={t('business.bookingDetailCancelBtn')}
              fullWidth
              onPress={() => handleStatus('canceled')}
            />
          </>
        ) : booking.status === 'awaiting_outcome' ? (
          <View style={styles.actionRow}>
            <PrimaryButton
              label={t('business.bookingDetailMarkCompleted')}
              style={{ flex: 1 }}
              loading={isPending}
              onPress={() => handleStatus('completed')}
            />
            <SecondaryButton
              label={t('business.bookingDetailNoShowBtn')}
              style={{ flex: 1 }}
              onPress={() => handleStatus('no_show')}
            />
          </View>
        ) : (
          <SecondaryButton
            label={t('business.bookingDetailRebook')}
            fullWidth
            onPress={() => goBack(router)}
          />
        )}
      </View>

      <RescheduleModal
        visible={showReschedule}
        durationMin={Math.max(15, durationMins)}
        busy={[]}
        isSubmitting={rescheduling}
        error={rescheduleError}
        onDateChange={setRescheduleDate}
        onClose={() => setShowReschedule(false)}
        onConfirm={handleConfirmReschedule}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card:             { marginHorizontal: H_PAD, marginBottom: 12 },
  statusStrip:      { alignItems: 'center', paddingVertical: 10 },

  // Pet Hero
  petHeroRow:       { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  petAvatar:        { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  petAvatarImg:     { width: 72, height: 72, borderRadius: 36 },
  petInfoCol:       { flex: 1, gap: 4 },
  petNameRow:       { flexDirection: 'row', alignItems: 'center' },
  ageRow:           { flexDirection: 'row', alignItems: 'center', marginTop: 2 },

  // Owner
  ownerRow:         { flexDirection: 'row', alignItems: 'center' },
  ownerInitials:    { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ownerInfo:        { flex: 1, marginLeft: 12, gap: 2 },
  ownerBtns:        { flexDirection: 'row', gap: 8 },
  contactBtn:       { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  // Booking Info
  infoRow:          { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoTextCol:      { flex: 1, gap: 2 },
  iconBox:          { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider:          { height: 1, marginVertical: 14 },
  timeRow:          { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  durationChip:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },

  // Notes
  notesRow:         { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },

  // Timeline (real event history)
  eventRow:         { flexDirection: 'row', gap: 12 },
  eventRail:        { alignItems: 'center', width: 22 },
  eventDot:         { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  eventLine:        { width: 2, flex: 1, marginVertical: 2, minHeight: 14 },
  eventBody:        { flex: 1, paddingBottom: 14 },

  // Action Bar
  actionBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: H_PAD, paddingTop: 12,
    borderTopWidth: 1, gap: 10,
  },
  actionRow:        { flexDirection: 'row', gap: 10 },
});
