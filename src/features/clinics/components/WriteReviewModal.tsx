import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ScreenContainer padded={false} keyboardAvoiding>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <AppText variant="h3">{isEdit ? t('clinics.editReview') : t('clinics.writeReview')}</AppText>
          <Pressable onPress={onClose} hitSlop={8}>
            <Feather name="x" size={22} color={theme.colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: theme.spacing.lg, gap: 20 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Star picker */}
          <View>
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
            <AppText variant="caption" style={{ color: theme.colors.danger }}>
              {error}
            </AppText>
          ) : null}

          <View style={{ gap: 10, marginTop: 4 }}>
            <PrimaryButton
              label={t('clinics.submitReview')}
              fullWidth
              loading={isPending}
              onPress={handleSubmit}
            />
            <SecondaryButton label={t('common.cancel')} fullWidth onPress={onClose} />
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root:   { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  stars: { flexDirection: 'row', gap: 8 },
});
