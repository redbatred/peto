import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FontAwesome5 } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { RatingStars } from '@/components/feedback/RatingStars';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { showToast } from '@/components/feedback/toastStore';
import { useAuthStore } from '@/store/authStore';
import { useProductReviews, useSubmitProductReview, useMyOrders } from '../hooks';

/** Reviews block for the product detail page: summary, list, and a gated rating sheet. */
export const ProductReviews: React.FC<{ listingId: string; rating: number; reviewCount: number }> = ({ listingId, rating, reviewCount }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const userId = useAuthStore((s) => s.user?.id);
  const { data: reviews = [] } = useProductReviews(listingId);
  const { data: orders = [] } = useMyOrders();
  const submit = useSubmitProductReview(listingId);

  // Only buyers with a fulfilled order containing this product may review.
  const canReview = useMemo(
    () => orders.some((o) => o.status === 'fulfilled' && o.items.some((it) => it.listingId === listingId)),
    [orders, listingId],
  );
  const mine = reviews.find((r) => r.userId === userId);

  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');

  const openSheet = () => { setStars(mine?.rating ?? 0); setComment(mine?.comment ?? ''); setOpen(true); };
  const send = () => {
    if (stars < 1) return;
    submit.mutate(
      { rating: stars, comment: comment.trim() || undefined },
      {
        onSuccess: () => { setOpen(false); showToast({ title: t('storefront.reviewThanks'), icon: 'check-circle', accent: 'success' }); },
        onError: () => showToast({ title: t('storefront.reviewFailed'), icon: 'x-circle', accent: 'danger' }),
      },
    );
  };

  return (
    <View style={{ marginTop: 24 }}>
      <View style={styles.headerRow}>
        <AppText variant="label">{t('storefront.reviewsTitle')}</AppText>
        {canReview ? (
          <Pressable onPress={openSheet} hitSlop={8}>
            <AppText variant="bodySm" color="brand" style={{ fontWeight: '700' }}>
              {mine ? t('storefront.editReview') : t('storefront.writeReview')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {reviewCount > 0 ? (
        <View style={styles.summary}>
          <AppText variant="h1">{rating.toFixed(1)}</AppText>
          <View>
            <RatingStars rating={rating} size={15} />
            <AppText variant="caption" color="secondary" style={{ marginTop: 3 }}>{t('storefront.productsReviewCount', { count: reviewCount })}</AppText>
          </View>
        </View>
      ) : (
        <AppText variant="bodySm" color="secondary" style={{ marginTop: 6 }}>{t('storefront.noReviews')}</AppText>
      )}

      {reviews.map((r) => (
        <View key={r.id} style={[styles.review, { borderTopColor: theme.colors.divider }]}>
          <View style={styles.reviewTop}>
            <AppText variant="bodySm" style={{ fontWeight: '700' }}>{r.userId === userId ? t('storefront.you') : (r.user?.fullName ?? '')}</AppText>
            <RatingStars rating={r.rating} size={11} />
          </View>
          {r.comment ? <AppText variant="bodySm" color="secondary" style={{ marginTop: 4 }}>{r.comment}</AppText> : null}
        </View>
      ))}

      {open ? (
        <BottomSheet onClose={() => setOpen(false)}>
          <View style={{ gap: 16, paddingBottom: 8 }}>
            <AppText variant="h3">{t('storefront.rateProduct')}</AppText>
            <View style={styles.starInput}>
              {[1, 2, 3, 4, 5].map((s) => (
                <Pressable key={s} onPress={() => setStars(s)} hitSlop={6}>
                  <FontAwesome5 name="star" solid size={34} color={s <= stars ? theme.colors.warning : theme.colors.border} />
                </Pressable>
              ))}
            </View>
            <TextAreaField label={t('storefront.reviewCommentLabel')} placeholder={t('storefront.reviewCommentPlaceholder')} value={comment} onChangeText={setComment} />
            <PrimaryButton label={t('storefront.submitReview')} fullWidth loading={submit.isPending} disabled={stars < 1} onPress={send} />
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  review: { borderTopWidth: 1, paddingTop: 12, marginTop: 12 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  starInput: { flexDirection: 'row', justifyContent: 'center', gap: 12, paddingVertical: 6 },
});
