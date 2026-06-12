import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as Notifications from 'expo-notifications';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useAppointments } from '@/store/AppointmentsContext';
import { useClinics } from '@/features/clinics/hooks/useClinics';
import { useSubmitReview } from '@/features/clinics/hooks/useClinicReviews';
import { useReviewPromptStore } from '@/store/reviewPromptStore';
import { useAuthStore } from '@/store/authStore';
import type { Appointment } from '@/types';

const REVIEW_WINDOW_MS = 3 * 24 * 60 * 60 * 1000; // only nudge for visits in the last 3 days
const REMINDER_DELAY_S = 15 * 60; // notify 15 min later if they skip

/** Completion time of an appointment (ms), preferring the explicit completedAt. */
function completedTime(a: Appointment): number {
  return Date.parse(a.completedAt ?? a.endsAt);
}

/**
 * App-wide host (mounted in the consumer tabs) that, shortly after a visit is
 * completed, slides up a quick star-rating sheet. If the customer skips, we
 * schedule a local "leave a review" notification 15 minutes later.
 */
export const ReviewPromptHost: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { appointments } = useAppointments();
  const { clinics } = useClinics();
  const { submitReview, isPending } = useSubmitReview();
  const isGuest = useAuthStore((s) => s.isGuest);
  const lastSeenAt = useReviewPromptStore((s) => s.lastSeenAt);
  const setLastSeen = useReviewPromptStore((s) => s.setLastSeen);

  const [active, setActive] = useState<{ appt: Appointment; t: number } | null>(null);
  const [rating, setRating] = useState(0);

  // The most recent completed visit we haven't prompted for yet (and that's recent).
  const candidate = useMemo(() => {
    if (isGuest) return null;
    const now = Date.now();
    return appointments
      .filter((a) => a.status === 'completed')
      .map((a) => ({ appt: a, t: completedTime(a) }))
      .filter((x) => Number.isFinite(x.t) && x.t > lastSeenAt && x.t >= now - REVIEW_WINDOW_MS)
      .sort((x, y) => y.t - x.t)[0] ?? null;
  }, [appointments, lastSeenAt, isGuest]);

  useEffect(() => {
    if (candidate && !active) {
      setActive(candidate);
      setRating(0);
    }
  }, [candidate, active]);

  if (!active) return null;

  const clinic = clinics.find((c) => c.id === active.appt.clinicId);
  const clinicName = clinic?.name ?? t('reviews.thisClinic', 'this clinic');

  const dismiss = () => {
    setLastSeen(active.t); // never prompt for this visit again
    setActive(null);
  };

  const handleSubmit = () => {
    if (rating < 1) return;
    submitReview(
      { clinicId: active.appt.clinicId, rating },
      { onSuccess: dismiss }, // keep the sheet open on error so they can retry
    );
  };

  const handleLater = async () => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: t('reviews.reminderTitle', 'Leave a review?'),
          body: t('reviews.reminderBody', { clinic: clinicName, defaultValue: `How was your visit to ${clinicName}? Tap to rate.` }),
          data: { screen: 'clinic', clinicId: active.appt.clinicId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: REMINDER_DELAY_S,
          channelId: 'peto-default',
        },
      });
    } catch {
      /* best-effort; skipping the reminder is fine */
    }
    dismiss();
  };

  return (
    <BottomSheet onClose={dismiss}>
      <View style={styles.content}>
        <AppText variant="h3" align="center">
          {t('reviews.promptTitle', 'How was your visit?')}
        </AppText>
        <AppText variant="bodySm" color="secondary" align="center" style={{ marginTop: 4 }}>
          {t('reviews.promptBody', { clinic: clinicName, defaultValue: `Rate ${clinicName}` })}
        </AppText>

        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Pressable key={star} onPress={() => setRating(star)} hitSlop={8}>
              <Feather
                name="star"
                size={40}
                color={star <= rating ? theme.colors.warning : theme.colors.border}
              />
            </Pressable>
          ))}
        </View>

        <PrimaryButton
          label={t('reviews.submit', 'Submit')}
          fullWidth
          loading={isPending}
          disabled={rating < 1}
          onPress={handleSubmit}
        />
        <Pressable onPress={handleLater} style={styles.later} accessibilityRole="button">
          <AppText variant="body" color="secondary">
            {t('reviews.later', 'Maybe later')}
          </AppText>
        </Pressable>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 8, gap: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 6 },
  later: { alignItems: 'center', paddingVertical: 10 },
});
