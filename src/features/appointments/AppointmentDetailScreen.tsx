import React, { useEffect, useState } from 'react';
import { goBack } from '@/lib/goBack';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from 'phosphor-react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { useAppointments } from '@/store/AppointmentsContext';
import { usePets } from '@/store/PetsContext';
import { useClinics } from '@/features/clinics/hooks/useClinics';
import { useStartConversation } from '@/features/chat/hooks';
import { useUpdateAppointment } from './hooks/useUpdateAppointment';
import { useCancelAppointment } from './hooks/useCancelAppointment';
import { useRescheduleAppointment } from './hooks/useRescheduleAppointment';
import { useAppointmentEvents } from './hooks/useAppointmentEvents';
import { AppointmentTimeline } from './components/AppointmentTimeline';
import { CancelAppointmentModal } from './components/CancelAppointmentModal';
import { RescheduleModal } from './components/RescheduleModal';
import { useClinicAvailability } from '@/features/bookAppointment/hooks/useClinicAvailability';
import { STATUS_META, isReschedulable } from './status';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { BookingPayCta } from '@/features/payments/BookingPayCta';
import { Badge } from '@/components/feedback/Badge';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { DangerButton } from '@/components/buttons/DangerButton';
import { AppointmentsIcon } from '@/components/icons';
import type { Appointment } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

type TFn = (key: string) => string;

const buildAppointmentTypeLabel = (t: TFn): Record<Appointment['type'], string> => ({
  vet:      t('visits.typeVet'),
  grooming: t('visits.typeGrooming'),
});

// ── Props ─────────────────────────────────────────────────────────────────────

interface AppointmentDetailScreenProps {
  id: string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const AppointmentDetailScreen: React.FC<AppointmentDetailScreenProps> = ({ id }) => {
  const theme  = useTheme();
  const router = useRouter();
  const { t }  = useTranslation();

  const appointmentTypeLabel = React.useMemo(() => buildAppointmentTypeLabel(t), [t]);

  const { appointments }          = useAppointments();
  const { pets }                  = usePets();
  const { clinics }                  = useClinics();
  const { updateAppointment, isPending: saving }  = useUpdateAppointment();
  const { cancelAppointment, isPending: cancelling } = useCancelAppointment();
  const { reschedule, isPending: rescheduling, error: rescheduleError } = useRescheduleAppointment();
  const { events } = useAppointmentEvents(id);
  const { mutate: startConversation } = useStartConversation();

  const appointment = appointments.find((a) => a.id === id);
  const pet         = appointment ? pets.find((p) => p.id === appointment.petId) : undefined;
  const clinic      = appointment ? clinics.find((c) => c.id === appointment.clinicId) : undefined;

  // Guard: appointment no longer in context (e.g. stale navigation)
  useEffect(() => {
    if (!appointment) goBack(router);
  }, [appointment, router]);

  const [notes, setNotes]             = useState(appointment?.notes ?? '');
  const [notesEdited, setNotesEdited]   = useState(false);
  const [showCancel, setShowCancel]     = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>(undefined);

  // Availability for the day picked in the reschedule modal (disables taken slots).
  const { busy } = useClinicAvailability(appointment?.clinicId, rescheduleDate);

  if (!appointment) return null;

  const isUpcoming = isReschedulable(appointment.status);
  const statusMeta = STATUS_META[appointment.status];
  const statusLabel = t(statusMeta.consumerKey);
  const statusTone = statusMeta.tone;

  const heroColor = isUpcoming || appointment.status === 'completed'
    ? theme.colors.primary
    : theme.colors.accent;

  const handleNotesChange = (text: string) => {
    setNotes(text);
    setNotesEdited(text !== (appointment.notes ?? ''));
  };

  const handleSaveNotes = () => {
    updateAppointment(
      { id, notes: notes.trim() || undefined },
      { onSuccess: () => setNotesEdited(false) },
    );
  };

  const handleConfirmCancel = () => {
    cancelAppointment(id, {
      onSuccess: () => {
        setShowCancel(false);
        goBack(router);
      },
    });
  };

  const handleConfirmReschedule = (startsAtIso: string) => {
    reschedule(
      { id, startsAt: startsAtIso },
      { onSuccess: () => setShowReschedule(false) },
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: theme.spacing.lg, gap: theme.spacing.md },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Header ── */}
        <View style={[styles.headerRow, { paddingVertical: theme.spacing.md }]}>
          <Pressable
            onPress={() => goBack(router)}
            accessibilityRole="button"
            style={[styles.backBtn, { borderColor: theme.colors.border }]}
          >
            <ArrowLeftIcon size={20} color={theme.colors.textSecondary} />
          </Pressable>
          <AppText variant="h2">{t('visits.detailTitle')}</AppText>
          <View style={styles.headerSpacer} />
        </View>

        {/* ── 2. Hero card ── */}
        <Card padded>
          <View style={styles.heroRow}>
            <View style={styles.iconBubble}>
              <AppointmentsIcon size={30} color={heroColor} variant={theme.mode} />
            </View>

            <View style={styles.heroBody}>
              <View style={styles.typeRow}>
                <AppText variant="h2" style={styles.typeLabel}>
                  {appointmentTypeLabel[appointment.type]}
                </AppText>
                <Badge label={statusLabel} tone={statusTone} />
              </View>

              <AppText variant="h3" style={{ marginBottom: theme.spacing.xxs }}>
                {format(new Date(appointment.startsAt), 'EEEE, d MMM yyyy')}
              </AppText>
              <AppText variant="body" color="secondary">
                {format(new Date(appointment.startsAt), 'h:mm a')}
                {' - '}
                {format(new Date(appointment.endsAt), 'h:mm a')}
              </AppText>
            </View>
          </View>
        </Card>

        {/* ── In-app payment (only shows when enabled + payable) ── */}
        <BookingPayCta appointmentId={id} />

        {/* ── 3. Pet row ── */}
        <Card padded>
          <AppText variant="caption" color="secondary" style={styles.rowLabel}>
            {t('visits.sectionPet')}
          </AppText>
          <View style={styles.infoRow}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: pet?.colorHex ?? theme.colors.primarySoft },
              ]}
            >
              {pet?.photoUrl ? (
                <Image source={{ uri: pet.photoUrl }} style={styles.avatarImg} />
              ) : (
                <AppText variant="h3" style={{ color: '#fff' }}>
                  {pet?.name[0]?.toUpperCase() ?? '?'}
                </AppText>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="body" style={styles.boldText}>
                {pet?.name ?? '-'}
              </AppText>
              <AppText variant="caption" color="secondary" style={{ textTransform: 'capitalize' }}>
                {[pet?.species, pet?.breed].filter(Boolean).join(' · ')}
              </AppText>
            </View>
          </View>
        </Card>

        {/* ── 4. Clinic row ── */}
        <Card
          padded
          onPress={
            clinic
              ? () =>
                  router.push({
                    pathname: '/clinic/[id]',
                    params: { id: clinic.id },
                  } as any)
              : undefined
          }
        >
          <AppText variant="caption" color="secondary" style={styles.rowLabel}>
            {t('visits.sectionClinic')}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AppText variant="body" style={styles.boldText}>
              {clinic?.name ?? '-'}
            </AppText>
            {clinic ? (
              <Feather name="chevron-right" size={16} color={theme.colors.textSecondary} />
            ) : null}
          </View>
          {clinic ? (
            <AppText variant="caption" color="secondary">
              {[clinic.addressLine, clinic.city].filter(Boolean).join(', ')}
            </AppText>
          ) : null}

          {clinic ? (
            <View style={styles.clinicActions}>
              <Pressable
                onPress={() =>
                  startConversation(clinic.id, {
                    onSuccess: ({ id }) => router.push(`/chat/${id}` as never),
                  })
                }
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('visits.messageClinic')}
                style={styles.clinicAction}
              >
                <Feather name="message-circle" size={14} color={theme.colors.primary} />
                <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>
                  {t('visits.message')}
                </AppText>
              </Pressable>
              {clinic.phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${clinic.phone}`)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('visits.callClinic')}
                  style={styles.clinicAction}
                >
                  <Feather name="phone" size={14} color={theme.colors.primary} />
                  <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>
                    {t('visits.call')}
                  </AppText>
                </Pressable>
              ) : null}
              {clinic.addressLine ? (
                <Pressable
                  onPress={() => {
                    const q = encodeURIComponent(`${clinic.addressLine}, ${clinic.city}`);
                    Linking.openURL(
                      Platform.OS === 'ios' ? `maps:?q=${q}` : `https://maps.google.com/?q=${q}`,
                    );
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('visits.getDirections')}
                  style={styles.clinicAction}
                >
                  <Feather name="navigation" size={14} color={theme.colors.primary} />
                  <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '600' }}>
                    {t('visits.directions')}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Card>

        {/* ── 5. Notes ── */}
        <Card padded>
          <AppText variant="caption" color="secondary" style={styles.rowLabel}>
            {t('visits.sectionNotes')}
          </AppText>
          {isUpcoming ? (
            <>
              <TextAreaField
                placeholder={t('visits.notesPlaceholder')}
                value={notes}
                onChangeText={handleNotesChange}
              />
              {notesEdited && (
                <PrimaryButton
                  label={t('visits.saveNotes')}
                  fullWidth
                  loading={saving}
                  onPress={handleSaveNotes}
                  style={{ marginTop: 8 }}
                />
              )}
            </>
          ) : (
            <AppText variant="body" color={notes ? 'primary' : 'secondary'}>
              {notes || t('visits.noNotes')}
            </AppText>
          )}
        </Card>

        {/* ── 5b. Status history ── */}
        <AppointmentTimeline events={events} />

        {/* ── 6. Actions ── */}
        {isUpcoming && (
          <View style={styles.cancelSection}>
            <PrimaryButton
              label={t('visits.reschedule')}
              fullWidth
              onPress={() => setShowReschedule(true)}
              style={{ marginBottom: theme.spacing.sm }}
            />
            <DangerButton
              label={t('visits.cancelAppointment')}
              fullWidth
              onPress={() => setShowCancel(true)}
            />
          </View>
        )}
      </ScrollView>

      <CancelAppointmentModal
        visible={showCancel}
        appointmentTypeLabel={appointmentTypeLabel[appointment.type]}
        startsAt={appointment.startsAt}
        petName={pet?.name}
        petPhotoUrl={pet?.photoUrl}
        onKeep={() => setShowCancel(false)}
        onConfirmCancel={handleConfirmCancel}
        isSubmitting={cancelling}
      />

      <RescheduleModal
        visible={showReschedule}
        durationMin={Math.max(
          15,
          Math.round((new Date(appointment.endsAt).getTime() - new Date(appointment.startsAt).getTime()) / 60_000),
        )}
        openingHours={clinic?.openingHours}
        busy={busy}
        isSubmitting={rescheduling}
        error={rescheduleError}
        onDateChange={setRescheduleDate}
        onClose={() => setShowReschedule(false)}
        onConfirm={handleConfirmReschedule}
      />
    </SafeAreaView>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroBody: {
    flex: 1,
  },
  iconBubble: {
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeLabel: {
    flex: 1,
    marginRight: 8,
  },
  rowLabel: {
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  clinicActions: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 12,
  },
  clinicAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  boldText: {
    fontWeight: '700',
  },
  cancelSection: {
    marginTop: 4,
  },
});
