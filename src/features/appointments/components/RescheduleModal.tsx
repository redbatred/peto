import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { slotStatus, isClinicClosedOn, type BusyInterval } from '@/features/bookAppointment/availability';
import type { OpeningHourSlot } from '@/types';

// 08:00 - 18:00 in 30-min steps, matching the booking wizard.
const TIME_SLOTS: string[] = (() => {
  const slots: string[] = [];
  for (let h = 8; h <= 18; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
    if (h < 18) slots.push(`${String(h).padStart(2, '0')}:30`);
  }
  return slots;
})();

function buildStartsAt(date: Date, slot: string): Date {
  const [h, m] = slot.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
}

interface RescheduleModalProps {
  visible: boolean;
  durationMin: number;
  openingHours?: OpeningHourSlot[];
  /** Busy intervals for the currently selected day (parent fetches these). */
  busy: BusyInterval[];
  isSubmitting?: boolean;
  error?: string | null;
  /** Notifies the parent when the selected day changes so it can refetch busy. */
  onDateChange: (date: Date | undefined) => void;
  onClose: () => void;
  onConfirm: (startsAtIso: string) => void;
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  visible,
  durationMin,
  openingHours,
  busy,
  isSubmitting = false,
  error,
  onDateChange,
  onClose,
  onConfirm,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const [date, setDate] = React.useState<Date | undefined>(undefined);
  const [slot, setSlot] = React.useState<string | null>(null);

  // Reset selection each time the modal opens.
  React.useEffect(() => {
    if (visible) {
      setDate(undefined);
      setSlot(null);
      onDateChange(undefined);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDate = (d: Date | undefined) => {
    setDate(d);
    setSlot(null);
    onDateChange(d);
  };

  const isSlotDisabled = (s: string) =>
    !!date && slotStatus({ slot: s, date, durationMin, openingHours, busy }).disabled;

  const handleConfirm = () => {
    if (!date || !slot) return;
    onConfirm(buildStartsAt(date, slot).toISOString());
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.colors.background }]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
          </View>

          <AppText variant="h3" style={{ marginBottom: 4 }}>
            {t('visits.rescheduleTitle')}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginBottom: 16 }}>
            {t('visits.rescheduleSubtitle')}
          </AppText>

          <DatePickerField
            label={t('booking.date')}
            value={date}
            onChange={handleDate}
            minimumDate={new Date()}
            isDateDisabled={(d) => isClinicClosedOn(openingHours, d)}
            placeholder={t('booking.selectDate')}
          />

          <AppText variant="label" style={{ marginTop: 12, marginBottom: 8 }}>
            {t('booking.time')}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.slotsRow}>
            {TIME_SLOTS.map((s) => {
              const active = slot === s;
              const disabled = isSlotDisabled(s);
              return (
                <Pressable
                  key={s}
                  onPress={() => setSlot(s)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active, disabled }}
                  style={[
                    styles.slotChip,
                    {
                      backgroundColor: active
                        ? theme.colors.primary
                        : disabled
                          ? theme.colors.disabled
                          : theme.colors.surface,
                      borderColor: active
                        ? theme.colors.primary
                        : disabled
                          ? theme.colors.disabled
                          : theme.colors.border,
                      borderRadius: theme.radii.pill,
                    },
                  ]}
                >
                  <AppText
                    variant="bodySm"
                    style={{
                      color: active
                        ? theme.colors.textOnPrimary
                        : disabled
                          ? theme.colors.disabledText
                          : theme.colors.textPrimary,
                      fontWeight: '600',
                      textDecorationLine: disabled ? 'line-through' : 'none',
                    }}
                  >
                    {s}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          {error ? (
            <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 10 }}>
              {error}
            </AppText>
          ) : null}

          <View style={styles.actions}>
            <SecondaryButton label={t('common.cancel')} onPress={onClose} style={{ flex: 1 }} disabled={isSubmitting} />
            <PrimaryButton
              label={t('visits.confirmReschedule')}
              onPress={handleConfirm}
              loading={isSubmitting}
              disabled={!date || !slot || isSubmitting}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 8,
  },
  handleWrap: { alignItems: 'center', paddingVertical: 8 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  slotsRow: { gap: 8, paddingVertical: 4 },
  slotChip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1.5 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
});
