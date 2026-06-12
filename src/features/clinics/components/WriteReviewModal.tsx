import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { AppText } from '@/components/typography/AppText';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useSubmitReview } from '../hooks/useClinicReviews';

interface WriteReviewModalProps {
  clinicId: string;
  visible: boolean;
  onClose: () => void;
  /** Existing review to edit; prefills the stars + comment. */
  initialRating?: number;
  initialComment?: string;
}

export const WriteReviewModal: React.FC<WriteReviewModalProps> = ({
  clinicId,
  visible,
  onClose,
  initialRating,
  initialComment,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { submitReview, isPending, error } = useSubmitReview();
  const isEdit = (initialRating ?? 0) > 0;
  const [rating, setRating] = useState(initialRating ?? 0);
  const [comment, setComment] = useState(initialComment ?? '');
  const [ratingError, setRatingError] = useState('');

  // Re-sync from the existing review each time the sheet opens.
  useEffect(() => {
    if (visible) {
      setRating(initialRating ?? 0);
      setComment(initialComment ?? '');
      setRatingError('');
    }
  }, [visible, initialRating, initialComment]);

  const handleSubmit = () => {
    if (rating < 1) { setRatingError(t('clinics.ratingRequired')); return; }
    submitReview(
      { clinicId, rating, comment: comment.trim() || undefined },
      {
        onSuccess: () => {
          setRating(0);
          setComment('');
          onClose();
        },
      },
    );
  };

  if (!visible) return null;

  // Reuses the shared BottomSheet (drag-to-dismiss, dim backdrop, native feel)
  // instead of a one-off slide-up Modal, matching every other sheet in the app.
  return (
    <BottomSheet onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={styles.header}>
          <AppText variant="h3">{isEdit ? t('clinics.editReview') : t('clinics.writeReview')}</AppText>
          <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <Feather name="x" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        {/* Star picker */}
        <View style={{ marginBottom: 18 }}>
          <AppText variant="label" style={{ marginBottom: 10 }}>{t('clinics.yourRating')}</AppText>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                onPress={() => { setRating(star); setRatingError(''); }}
                hitSlop={8}
              >
                <Feather
                  name="star"
                  size={36}
                  color={star <= rating ? theme.colors.warning : theme.colors.border}
                />
              </Pressable>
            ))}
          </View>
          {ratingError ? (
            <AppText variant="caption" style={{ color: theme.colors.danger, marginTop: 4 }}>
              {ratingError}
            </AppText>
          ) : null}
        </View>

        {/* Comment */}
        <TextAreaField
          label={t('clinics.commentLabel')}
          placeholder={t('clinics.commentPlaceholder')}
          value={comment}
          onChangeText={setComment}
          numberOfLines={4}
        />

        {error ? (
          <AppText variant="caption" style={{ color: theme.colors.danger, marginTop: 8 }}>
            {error}
          </AppText>
        ) : null}

        <View style={{ gap: 10, marginTop: 18 }}>
          <PrimaryButton
            label={t('clinics.submitReview')}
            fullWidth
            loading={isPending}
            onPress={handleSubmit}
          />
          <SecondaryButton label={t('common.cancel')} fullWidth onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  stars: { flexDirection: 'row', gap: 8 },
});
