import React from 'react';
import { goBack } from '@/lib/goBack';
import {
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import type { OpeningHourSlot, Service, Listing, ListingType } from '@/types';
import { useClinic } from './hooks/useClinic';
import { useClinicReviews } from './hooks/useClinicReviews';
import { useClinicListings } from '@/features/storefront/hooks';
import { ProductCard } from '@/features/storefront/components/ProductCard';
import { CartBar } from '@/features/storefront/components/CartBar';
import { useAppointments } from '@/features/appointments/hooks/useAppointments';
import { useStartConversation, useReport } from '@/features/chat/hooks';
import type { ReportReason } from '@/types';
import { useAuthStore } from '@/store/authStore';
import { useRequireAuth } from '@/lib/auth/AuthPromptProvider';
import { useDialog } from '@/components/feedback/DialogProvider';
import { WriteReviewModal } from './components/WriteReviewModal';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/feedback/Badge';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { SectionHeader } from '@/components/layout/SectionHeader';
import { MediaThumb } from '@/components/media/MediaThumb';
import { PhotoStack } from '@/components/media/PhotoStack';

// ── Helpers ───────────────────────────────────────────────────────────────────

const DAY_LABEL_KEYS = [
  'clinics.daySun',
  'clinics.dayMon',
  'clinics.dayTue',
  'clinics.dayWed',
  'clinics.dayThu',
  'clinics.dayFri',
  'clinics.daySat',
] as const;

const KIND_LABEL_KEYS: Record<string, string> = {
  vet: 'clinics.kindVet',
  grooming: 'clinics.kindGrooming',
  both: 'clinics.kindBoth',
  petshop: 'clinics.kindPetshop',
  walker: 'clinics.kindWalker',
};

const LISTING_TYPE_LABEL: Record<ListingType, string> = {
  food: 'business.listingsTypeFood',
  item: 'business.listingsTypeItem',
  pet: 'business.listingsTypePet',
};

function computeIsOpen(hours: OpeningHourSlot[]): boolean {
  const now = new Date();
  const day = now.getDay() as OpeningHourSlot['day'];
  const slot = hours.find((h) => h.day === day);
  if (!slot || slot.isClosed) return false;
  const [oh, om] = slot.opensAt.split(':').map(Number);
  const [ch, cm] = slot.closesAt.split(':').map(Number);
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= oh * 60 + om && mins < ch * 60 + cm;
}

function formatPrice(priceCents: number, currency: string): string {
  return `${currency} ${(priceCents / 100).toFixed(0)}`;
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface ClinicProfileScreenProps {
  clinicId: string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const ClinicProfileScreen: React.FC<ClinicProfileScreenProps> = ({
  clinicId,
}) => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { clinic, isLoading, isError, refetch } = useClinic(clinicId);
  const { data: listings } = useClinicListings(clinicId);
  const { mutate: startConversation } = useStartConversation();
  const { mutate: report } = useReport();
  const { requireAuth } = useRequireAuth();
  const dialog = useDialog();

  const handleReportReview = async (reviewId: string) => {
    const submit = (reason: ReportReason) =>
      report(
        { targetType: 'review', targetId: reviewId, reason },
        {
          onSuccess: () =>
            void dialog.alert({
              title: t('clinics.reportSubmittedTitle'),
              message: t('clinics.reportSubmittedMessage'),
              tone: 'success',
            }),
        },
      );
    const choice = await dialog.choose({
      title: t('clinics.reportReviewTitle'),
      message: t('clinics.reportReviewMessage'),
      options: [
        { label: t('clinics.reportReasonSpam'), value: 'spam' },
        { label: t('clinics.reportReasonInappropriate'), value: 'inappropriate' },
      ],
    });
    if (choice === 'spam') submit('spam');
    else if (choice === 'inappropriate') submit('inappropriate');
  };

  const handleReportClinic = async () => {
    const submit = (reason: ReportReason) =>
      report(
        { targetType: 'clinic', targetId: clinicId, reason },
        {
          onSuccess: () =>
            void dialog.alert({
              title: t('clinics.reportSubmittedTitle'),
              message: t('clinics.reportSubmittedMessage'),
              tone: 'success',
            }),
        },
      );
    const choice = await dialog.choose({
      title: t('clinics.reportClinicTitle'),
      message: t('clinics.reportClinicMessage'),
      options: [
        { label: t('clinics.reportReasonInappropriateContent'), value: 'inappropriate' },
        { label: t('clinics.reportReasonSpamScam'), value: 'spam' },
        { label: t('clinics.reportReasonHarassment'), value: 'harassment' },
      ],
    });
    if (choice === 'inappropriate') submit('inappropriate');
    else if (choice === 'spam') submit('spam');
    else if (choice === 'harassment') submit('harassment');
  };
  const { reviews, refetch: refetchReviews } = useClinicReviews(clinicId);
  const { appointments } = useAppointments();
  const { user } = useAuthStore();

  // Contact details (phone, exact address, directions, website) unlock only once
  // the user has an active booking with this clinic. Pre-booking we keep the
  // funnel on-platform: in-app Message + Book, plus the general area, so people
  // book here instead of calling the clinic directly. Industry-standard
  // anti-disintermediation pattern.
  const hasBooking = React.useMemo(
    () =>
      appointments.some(
        (a) => a.clinicId === clinicId && a.status !== 'canceled',
      ),
    [appointments, clinicId],
  );
  const [refreshing, setRefreshing] = React.useState(false);
  const [showReviewModal, setShowReviewModal] = React.useState(false);

  // The user's own review (if any), and whether they're allowed to leave one:
  // reviews are gated to customers who actually completed an appointment here.
  const myReview = React.useMemo(
    () => reviews.find((r) => r.userId === user?.id) ?? null,
    [reviews, user],
  );
  const canReview = React.useMemo(
    () => appointments.some((a) => a.clinicId === clinicId && a.status === 'completed'),
    [appointments, clinicId],
  );

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchReviews()]);
    setRefreshing(false);
  }, [refetch, refetchReviews]);

  const isOpen = React.useMemo(
    () =>
      clinic?.openingHours && clinic.openingHours.length > 0
        ? computeIsOpen(clinic.openingHours)
        : undefined,
    [clinic],
  );

  // Grouped services
  const groupedServices = React.useMemo<[string, Service[]][]>(() => {
    const map = new Map<string, Service[]>();
    (clinic?.services ?? []).forEach((s) => {
      const arr = map.get(s.category) ?? [];
      arr.push(s);
      map.set(s.category, arr);
    });
    return Array.from(map.entries());
  }, [clinic]);

  // Shop products grouped into a catalog/menu: by category, or by type when a
  // product has no category (so everything sits under a clear heading).
  const groupedListings = React.useMemo<[string, Listing[]][]>(() => {
    const map = new Map<string, Listing[]>();
    (listings ?? []).forEach((l) => {
      const key = l.category?.trim() ? l.category.trim() : `@${l.type}`;
      const arr = map.get(key) ?? [];
      arr.push(l);
      map.set(key, arr);
    });
    return Array.from(map.entries());
  }, [listings]);

  // ── Guards ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <ScreenContainer padded={false}>
        <Header
          title=""
          onBack={() => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
        <LoadingState />
      </ScreenContainer>
    );
  }

  if (isError || !clinic) {
    return (
      <ScreenContainer padded={false}>
        <Header
          title=""
          onBack={() => goBack(router)}
          style={{ paddingHorizontal: theme.spacing.lg }}
        />
        <ErrorState onRetry={refetch} />
      </ScreenContainer>
    );
  }

  // ── Helpers (tap actions) ─────────────────────────────────────────────────

  const handleCall = () => {
    if (clinic.phone) Linking.openURL(`tel:${clinic.phone}`);
  };

  const handleDirections = () => {
    // Route to exact coordinates when we have them (most accurate), else the
    // address. Use the directions schemes (daddr / dir) so it opens a ROUTE from
    // the user's current location, not just a place search.
    // Exact coords once unlocked (post-booking); otherwise the approximate area
    // coords, falling back to the address. All open a route, not just a pin.
    const lat = clinic.latitude ?? clinic.approxLat;
    const lng = clinic.longitude ?? clinic.approxLng;
    const dest =
      lat != null && lng != null
        ? `${lat},${lng}`
        : encodeURIComponent(`${clinic.addressLine}, ${clinic.city}`);
    const url =
      Platform.OS === 'ios'
        ? `maps://?daddr=${dest}&dirflg=d`
        : `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
    Linking.openURL(url);
  };

  const handleWebsite = () => {
    if (clinic.websiteUrl) Linking.openURL(clinic.websiteUrl);
  };

  const handleBook = () => {
    requireAuth(
      () => router.push(`/book-appointment?clinicId=${clinic.id}` as any),
      { title: t('clinics.signInToBookTitle'), message: t('clinics.signInToBookMessage') },
    );
  };

  const handleMessage = () => {
    requireAuth(
      () =>
        startConversation(clinic.id, {
          onSuccess: ({ id }) => router.push(`/chat/${id}` as any),
        }),
      { title: t('clinics.signInToMessageTitle'), message: t('clinics.signInToMessageMessage') },
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer padded={false}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* ── Hero ── */}
        <View style={styles.heroContainer}>
          {clinic.imageUrl ? (
            <Image
              source={{ uri: clinic.imageUrl }}
              style={styles.heroImage}
              contentFit="cover"
              transition={200}
              cachePolicy="memory-disk"
            />
          ) : (
            <View
              style={[
                styles.heroImage,
                { backgroundColor: theme.colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
              ]}
            >
              <Feather
                name={clinic.kind === 'grooming' ? 'scissors' : 'activity'}
                size={56}
                color={theme.colors.primary}
              />
            </View>
          )}

          {/* Gradient overlay for text readability */}
          <View style={styles.heroOverlay} />

          {/* Back button */}
          <Pressable
            onPress={() => goBack(router)}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={[
              styles.backButton,
              { backgroundColor: theme.colors.card, borderRadius: theme.radii.md },
            ]}
          >
            <Feather name="arrow-left" size={20} color={theme.colors.textPrimary} />
          </Pressable>

          {/* Open/closed badge */}
          {isOpen !== undefined && (
            <View style={styles.openBadge}>
              <Badge
                label={isOpen ? t('clinics.open') : t('clinics.closed')}
                tone={isOpen ? 'success' : 'neutral'}
              />
            </View>
          )}
        </View>

        {/* ── Identity section ── */}
        <View
          style={[
            styles.identitySection,
            { backgroundColor: theme.colors.background, paddingHorizontal: theme.spacing.lg },
          ]}
        >
          <AppText variant="h2" style={{ marginBottom: 4 }}>
            {clinic.name}
          </AppText>

          <View style={styles.identityMeta}>
            <Badge label={KIND_LABEL_KEYS[clinic.kind] ? t(KIND_LABEL_KEYS[clinic.kind]) : clinic.kind} tone="primary" />
            <View style={styles.ratingRow}>
              <Feather name="star" size={14} color={theme.colors.warning} />
              <AppText
                variant="bodySm"
                style={{ color: theme.colors.warning, marginLeft: 4 }}
              >
                {clinic.rating.toFixed(1)}
              </AppText>
              <AppText variant="bodySm" color="secondary" style={{ marginLeft: 4 }}>
                {t('clinics.reviewCount', { count: clinic.reviewCount })}
              </AppText>
            </View>
          </View>

          <View style={styles.addressRow}>
            <Feather name="map-pin" size={14} color={theme.colors.textSecondary} />
            <AppText variant="bodySm" color="secondary" style={{ marginLeft: 6 }}>
              {clinic.addressLine}, {clinic.city}
            </AppText>
          </View>
        </View>

        {/* ── Quick-action pills ── */}
        <View
          style={[
            styles.pillRow,
            { paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.md },
          ]}
        >
          <ActionPill icon="message-circle" label={t('clinics.message')} onPress={handleMessage} />
          <ActionPill icon="navigation" label={t('clinics.directions')} onPress={handleDirections} />
          {hasBooking && clinic.phone ? (
            <ActionPill icon="phone" label={t('clinics.call')} onPress={handleCall} />
          ) : null}
          {hasBooking && clinic.websiteUrl ? (
            <ActionPill icon="globe" label={t('clinics.website')} onPress={handleWebsite} />
          ) : null}
        </View>

        {!hasBooking && clinic.hasPhone ? (
          <AppText
            variant="caption"
            color="tertiary"
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: 6 }}
          >
            {t('clinics.phoneUnlockNote')}
          </AppText>
        ) : null}

        {/* ── Book CTA (service businesses only; stores sell, not book) ── */}
        {clinic.takesBookings !== false ? (
          <View
            style={{
              paddingHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.md,
            }}
          >
            <PrimaryButton label={t('clinics.bookAppointment')} onPress={handleBook} fullWidth />
          </View>
        ) : null}

        {/* ── About ── */}
        {clinic.description ? (
          <View
            style={{
              paddingHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.xl,
            }}
          >
            <SectionHeader title={t('clinics.about')} />
            <Card padded>
              <AppText variant="body" color="secondary">
                {clinic.description}
              </AppText>
            </Card>
          </View>
        ) : null}

        {/* ── Gallery ── */}
        {clinic.gallery && clinic.gallery.length > 0 ? (
          <View style={{ marginTop: theme.spacing.xl }}>
            <View style={{ paddingHorizontal: theme.spacing.lg }}>
              <SectionHeader title={t('clinics.gallery')} />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingHorizontal: theme.spacing.lg }}
            >
              {clinic.gallery.map((m, i) => (
                <MediaThumb key={`${m.url}-${i}`} item={m} size={130} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* ── Opening Hours ── */}
        {clinic.openingHours && clinic.openingHours.length > 0 ? (
          <View
            style={{
              paddingHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.xl,
            }}
          >
            <SectionHeader title={t('clinics.openingHours')} />
            <Card padded>
              {([0, 1, 2, 3, 4, 5, 6] as OpeningHourSlot['day'][]).map((day) => {
                const slot = clinic.openingHours!.find((h) => h.day === day);
                const todayDay = new Date().getDay() as OpeningHourSlot['day'];
                const isToday = day === todayDay;
                return (
                  <View
                    key={day}
                    style={[
                      styles.hoursRow,
                      isToday && {
                        backgroundColor: theme.colors.primarySoft,
                        borderRadius: theme.radii.sm,
                        paddingHorizontal: theme.spacing.sm,
                      },
                    ]}
                  >
                    <AppText
                      variant="bodySm"
                      style={{
                        fontWeight: isToday ? '700' : '400',
                        color: isToday
                          ? theme.colors.primary
                          : theme.colors.textPrimary,
                        width: 40,
                      }}
                    >
                      {t(DAY_LABEL_KEYS[day])}
                    </AppText>
                    <AppText
                      variant="bodySm"
                      color={slot?.isClosed ? 'secondary' : undefined}
                      style={{
                        fontWeight: isToday ? '600' : '400',
                        color: slot?.isClosed
                          ? theme.colors.textSecondary
                          : isToday
                          ? theme.colors.primary
                          : theme.colors.textPrimary,
                      }}
                    >
                      {!slot || slot.isClosed
                        ? t('clinics.closed')
                        : `${slot.opensAt} - ${slot.closesAt}`}
                    </AppText>
                  </View>
                );
              })}
            </Card>
          </View>
        ) : null}

        {/* ── Services ── */}
        {groupedServices.length > 0 ? (
          <View
            style={{
              paddingHorizontal: theme.spacing.lg,
              marginTop: theme.spacing.xl,
            }}
          >
            <SectionHeader title={t('clinics.services')} />
            {groupedServices.map(([category, svcs]) => (
              <View key={category} style={{ marginBottom: theme.spacing.md }}>
                <AppText
                  variant="caption"
                  style={{
                    textTransform: 'uppercase',
                    color: theme.colors.textSecondary,
                    marginBottom: theme.spacing.xs,
                    letterSpacing: 0.5,
                  }}
                >
                  {category.replace(/-/g, ' ')}
                </AppText>
                <Card>
                  {svcs.map((svc, idx) => {
                    const firstMedia = svc.media?.[0];
                    return (
                      <View key={svc.id}>
                        <View style={styles.serviceRow}>
                          {/* Leading photo stack (fanned cards; opens a deck) */}
                          {firstMedia ? <PhotoStack media={svc.media!} size={54} /> : null}

                          {/* Name + description + duration */}
                          <View style={styles.serviceInfo}>
                            <AppText variant="body" style={{ fontWeight: '600' }} numberOfLines={1}>
                              {svc.name}
                            </AppText>
                            {svc.description ? (
                              <AppText variant="bodySm" color="secondary" numberOfLines={2}>
                                {svc.description}
                              </AppText>
                            ) : null}
                            <View style={styles.serviceMeta}>
                              <Feather name="clock" size={12} color={theme.colors.textSecondary} />
                              <AppText variant="caption" color="secondary" style={{ marginLeft: 4 }}>
                                {t('clinics.durationMin', { count: svc.durationMin })}
                              </AppText>
                            </View>
                          </View>

                          {/* Price */}
                          <AppText variant="body" style={{ fontWeight: '700', color: theme.colors.primary }}>
                            {formatPrice(svc.priceCents, svc.currency)}
                          </AppText>
                        </View>
                        {idx < svcs.length - 1 ? (
                          <View style={[styles.divider, { backgroundColor: theme.colors.divider }]} />
                        ) : null}
                      </View>
                    );
                  })}
                </Card>
              </View>
            ))}
          </View>
        ) : null}

        {/* ── Shop (catalog grouped by category, menu-style) ── */}
        {groupedListings.length > 0 ? (
          <View style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.xl }}>
            <SectionHeader title={t('storefront.shop')} />
            {groupedListings.map(([key, items]) => {
              const label = key.startsWith('@')
                ? t(LISTING_TYPE_LABEL[key.slice(1) as ListingType])
                : key.replace(/-/g, ' ');
              return (
                <View key={key} style={{ marginBottom: theme.spacing.md }}>
                  <AppText
                    variant="caption"
                    style={{ textTransform: 'uppercase', color: theme.colors.textSecondary, marginBottom: theme.spacing.xs, letterSpacing: 0.5 }}
                  >
                    {label}
                  </AppText>
                  <View style={{ gap: 10 }}>
                    {items.map((l) => (
                      <ProductCard key={l.id} listing={l} />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* ── Contact section (phone/email/website, unlocked after booking) ──
            Location lives in the header + Directions action, so it isn't
            repeated here as a confusing clickable row. */}
        {hasBooking && (clinic.phone || clinic.email || clinic.websiteUrl) ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.lg,
            marginTop: theme.spacing.xl,
            marginBottom: theme.spacing.xxl,
          }}
        >
          <SectionHeader title={t('clinics.contact')} />
          <Card>
            {clinic.phone ? (
              <Pressable onPress={handleCall} style={styles.contactRow}>
                <Feather name="phone" size={18} color={theme.colors.primary} />
                <AppText variant="body" style={{ marginLeft: theme.spacing.md, color: theme.colors.primary }}>
                  {clinic.phone}
                </AppText>
              </Pressable>
            ) : null}
            {clinic.email ? (
              <Pressable
                onPress={() => Linking.openURL(`mailto:${clinic.email}`)}
                style={styles.contactRow}
              >
                <Feather name="mail" size={18} color={theme.colors.textSecondary} />
                <AppText variant="body" color="secondary" style={{ marginLeft: theme.spacing.md }}>
                  {clinic.email}
                </AppText>
              </Pressable>
            ) : null}
            {clinic.websiteUrl ? (
              <Pressable onPress={handleWebsite} style={styles.contactRow}>
                <Feather name="globe" size={18} color={theme.colors.primary} />
                <AppText
                  variant="body"
                  style={{ marginLeft: theme.spacing.md, color: theme.colors.primary }}
                  numberOfLines={1}
                >
                  {clinic.websiteUrl.replace(/^https?:\/\//, '')}
                </AppText>
              </Pressable>
            ) : null}
          </Card>
        </View>
        ) : null}

        {/* ── Reviews ── */}
        <View
          style={{
            paddingHorizontal: theme.spacing.lg,
            marginTop: theme.spacing.xl,
            marginBottom: theme.spacing.xxl,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing.sm }}>
            <AppText variant="h2" style={{ flex: 1 }}>{t('clinics.reviews')}</AppText>
            {myReview || canReview ? (
              <Pressable onPress={() => setShowReviewModal(true)}>
                <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600' }}>
                  {myReview ? t('clinics.editReview') : t('clinics.writeReview')}
                </AppText>
              </Pressable>
            ) : null}
          </View>

          {reviews.length === 0 ? (
            <Card padded>
              <AppText variant="bodySm" color="secondary" style={{ textAlign: 'center' }}>
                {t('clinics.noReviews')}
              </AppText>
            </Card>
          ) : (
            reviews.map((review) => (
              <Card padded key={review.id} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <View style={[styles.avatarCircle, { backgroundColor: theme.colors.primary }]}>
                    <AppText variant="caption" style={{ color: '#fff', fontWeight: '700' }}>
                      {review.user.fullName.slice(0, 1).toUpperCase()}
                    </AppText>
                  </View>
                  <View style={{ flex: 1, marginLeft: 8 }}>
                    <AppText variant="body" style={{ fontWeight: '700' }}>{review.user.fullName}</AppText>
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                      {[1,2,3,4,5].map((s) => (
                        <Feather
                          key={s}
                          name="star"
                          size={12}
                          color={s <= review.rating ? theme.colors.warning : theme.colors.border}
                        />
                      ))}
                    </View>
                  </View>
                  {review.userId !== user?.id ? (
                    <Pressable
                      onPress={() => handleReportReview(review.id)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t('clinics.reportReviewTitle')}
                    >
                      <Feather name="flag" size={15} color={theme.colors.textTertiary} />
                    </Pressable>
                  ) : null}
                </View>
                {review.comment ? (
                  <AppText variant="bodySm" color="secondary">{review.comment}</AppText>
                ) : null}
              </Card>
            ))
          )}
        </View>

        <Pressable
          onPress={handleReportClinic}
          style={styles.reportClinic}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('clinics.reportClinic')}
        >
          <Feather name="flag" size={14} color={theme.colors.textTertiary} />
          <AppText variant="caption" color="tertiary">{t('clinics.reportClinic')}</AppText>
        </Pressable>

        {/* room for the floating cart bar */}
        <View style={{ height: 96 }} />
      </ScrollView>

      <CartBar clinicId={clinic.id} onPress={() => router.push('/checkout' as never)} />

      <WriteReviewModal
        clinicId={clinic.id}
        visible={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        initialRating={myReview?.rating}
        initialComment={myReview?.comment ?? undefined}
      />
    </ScreenContainer>
  );
};

// ── ActionPill ────────────────────────────────────────────────────────────────

interface ActionPillProps {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  onPress: () => void;
}

const ActionPill: React.FC<ActionPillProps> = ({ icon, label, onPress }) => {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.actionPill,
        {
          backgroundColor: pressed
            ? theme.colors.primarySoft
            : theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.lg,
        },
      ]}
    >
      <Feather name={icon} size={20} color={theme.colors.primary} />
      <AppText
        variant="caption"
        style={{ color: theme.colors.primary, marginTop: 4, fontWeight: '600' }}
      >
        {label}
      </AppText>
    </Pressable>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  reportClinic: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 18,
    marginTop: 4,
  },
  heroContainer: {
    height: 220,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.20)',
  },
  backButton: {
    position: 'absolute',
    top: 16,
    left: 16,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  identitySection: {
    paddingTop: 16,
    paddingBottom: 8,
  },
  identityMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
  },
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 12,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  // minWidth:0 lets the text wrap normally instead of collapsing to one word per line.
  serviceInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  serviceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
