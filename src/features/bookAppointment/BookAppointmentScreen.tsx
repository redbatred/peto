import React from 'react';
import { goBack as safeBack } from '@/lib/goBack';
import {
  BackHandler,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  FadeInRight,
  FadeOutLeft,
  FadeInLeft,
  FadeOutRight,
} from 'react-native-reanimated';
import { useRouter, type Href } from 'expo-router';
import { XIcon, ArrowRightIcon } from 'phosphor-react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { differenceInYears } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { useClinicAvailability } from './hooks/useClinicAvailability';
import { slotStatus, isClinicClosedOn } from './availability';
import { usePaymentsConfig } from '@/features/payments/usePaymentsConfig';
import { PAYMENTS_PREVIEW } from '@/lib/config';
import { notifyBookingAction } from '@/lib/bookingToasts';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { Card } from '@/components/cards/Card';
import { ClinicCard } from '@/components/cards/ClinicCard';
import { BookCareIcon, MyPetsIcon } from '@/components/icons';
import {
  StepProgressBar,
  type StepConfig,
} from '@/components/navigation/StepProgressBar';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useCreateAppointment } from '@/features/appointments/hooks/useCreateAppointment';
import { useClinics } from '@/features/clinics/hooks/useClinics';
import { useServices } from '@/features/clinics/hooks/useServices';
import { ClinicFilterBar } from '@/features/clinics/components/ClinicFilterBar';
import { filterAndSortClinics, type ClinicSort } from '@/features/clinics/clinicFilter';
import type { AppointmentType, Clinic, Pet, Service } from '@/types';

// ── Types ─────────────────────────────────────────────────────────────────────

type AppointmentTypeSelection = 'vet' | 'grooming';
type Step = 0 | 1 | 2 | 3;

interface BookingForm {
  pet: Pet | null;
  appointmentType: AppointmentTypeSelection | null;
  service: Service | null;
  clinic: Clinic | null;
  date: Date | undefined;
  timeSlot: string | null;
  paymentMethod: 'card' | 'clinic';
}

interface BookingErrors {
  pet?: string;
  appointmentType?: string;
  service?: string;
  clinic?: string;
  date?: string;
  timeSlot?: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const BOOKING_STEPS: StepConfig[] = [
  { label: 'booking.stepPet',     renderIcon: (c) => <FontAwesome5 name="paw" size={18} color={c} /> },
  { label: 'booking.stepService', renderIcon: (c) => <Feather name="heart" size={20} color={c} /> },
  { label: 'booking.stepClinic',  renderIcon: (c) => <Feather name="home" size={20} color={c} /> },
  { label: 'booking.stepConfirm', renderIcon: (c) => <Feather name="check" size={20} color={c} /> },
];

const SPECIES_ICON: Record<string, string> = {
  dog: 'dog',
  cat: 'cat',
  bird: 'dove',
  rabbit: 'paw',
  other: 'paw-alt',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function generateTimeSlots(): string[] {
  const slots: string[] = [];
  for (let h = 8; h <= 18; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
    if (h < 18) {
      slots.push(`${String(h).padStart(2, '0')}:30`);
    }
  }
  return slots;
}

function formatPrice(priceCents: number, currency: string): string {
  const amount = (priceCents / 100).toFixed(0);
  return `${amount} ${currency}`;
}

function buildStartsAt(date: Date, timeSlot: string): Date {
  const [hours, minutes] = timeSlot.split(':').map(Number);
  const result = new Date(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

const TIME_SLOTS = generateTimeSlots();

// ── petAgePill helper ─────────────────────────────────────────────────────────

function petAgePill(pet: Pet, t: (key: string, opts?: Record<string, unknown>) => string): string | null {
  const parts: string[] = [];
  if (pet.birthDate) {
    const age = differenceInYears(new Date(), new Date(pet.birthDate));
    parts.push(t(age === 1 ? 'visits.years_one' : 'visits.years_other', { count: age }));
  }
  if (pet.gender === 'male') parts.push(t('visits.male'));
  else if (pet.gender === 'female') parts.push(t('visits.female'));
  return parts.length > 0 ? parts.join(' • ') : null;
}



// ── Props ─────────────────────────────────────────────────────────────────────

interface BookAppointmentScreenProps {
  initialType?: AppointmentTypeSelection;
  initialPetId?: string;
  initialClinicId?: string;
}

// ── Selection check "sticker" shown on the chosen card ─────────────────────────

const SelectionBadge: React.FC = () => {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.selectionBadge,
        { backgroundColor: theme.colors.primary, borderColor: theme.colors.background },
      ]}
    >
      <Feather name="check" size={13} color={theme.colors.textOnPrimary} />
    </View>
  );
};

// ── Screen ────────────────────────────────────────────────────────────────────

export const BookAppointmentScreen: React.FC<BookAppointmentScreenProps> = ({
  initialType,
  initialPetId,
  initialClinicId,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { pets } = usePets();
  const { clinics }                          = useClinics();
  const { services }                         = useServices();
  const { createAppointment, isPending, error: bookingError } = useCreateAppointment();
  const paymentsConfig = usePaymentsConfig();

  const [step, setStep] = React.useState<Step>(0);
  const [forward, setForward] = React.useState(true);
  const [done, setDone] = React.useState(false);
  const [errors, setErrors] = React.useState<BookingErrors>({});

  const [form, setForm] = React.useState<BookingForm>(() => ({
    // Pre-select the requested pet, or auto-select when the user has just one.
    pet: initialPetId
      ? (pets.find((p) => p.id === initialPetId) ?? null)
      : pets.length === 1
        ? pets[0]
        : null,
    appointmentType: initialType ?? null,
    service: null,
    clinic: initialClinicId ? (clinics.find((c) => c.id === initialClinicId) ?? null) : null,
    date: undefined,
    timeSlot: null,
    paymentMethod: 'clinic',
  }));

  // In-app payment is offered only when Mangopay is live AND the service is
  // priced in a currency it can settle (ALL-priced services stay pay-at-clinic).
  // The preview flag (preview channel only) shows it regardless, for review.
  const canPayInApp =
    !!form.service &&
    (PAYMENTS_PREVIEW ||
      (paymentsConfig.enabled && paymentsConfig.currencies.includes(form.service.currency)));

  const setField = <K extends keyof BookingForm>(
    key: K,
    value: BookingForm[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // ── Filtered data ───────────────────────────────────────────────────────────

  const availableClinics = React.useMemo(
    () => form.appointmentType
      ? clinics.filter((c) => c.kind === form.appointmentType || c.kind === 'both')
      : [],
    [clinics, form.appointmentType],
  );

  const availableServices = React.useMemo(() => {
    if (!form.appointmentType) return [];
    const eligibleClinicIds = new Set(availableClinics.map((c) => c.id));
    return services.filter((s) => eligibleClinicIds.has(s.clinicId));
  }, [services, availableClinics, form.appointmentType]);

  // Clinic step search + sort (over the kind-eligible clinics).
  const [clinicQuery, setClinicQuery] = React.useState('');
  const [clinicSort, setClinicSort] = React.useState<ClinicSort>('rating');
  const displayedClinics = React.useMemo(
    () => filterAndSortClinics(availableClinics, { query: clinicQuery, sort: clinicSort }),
    [availableClinics, clinicQuery, clinicSort],
  );

  // ── Availability (disable booked / closed / past slots) ─────────────────────
  const { busy } = useClinicAvailability(form.clinic?.id, form.date);
  const slotDurationMin = form.service?.durationMin ?? 30;

  const isSlotDisabled = React.useCallback(
    (slot: string) =>
      !!form.date &&
      slotStatus({
        slot,
        date: form.date,
        durationMin: slotDurationMin,
        openingHours: form.clinic?.openingHours,
        busy,
      }).disabled,
    [form.date, form.clinic?.openingHours, slotDurationMin, busy],
  );

  // If the chosen slot becomes unavailable (date/clinic change, new booking), clear it.
  React.useEffect(() => {
    if (form.timeSlot && isSlotDisabled(form.timeSlot)) {
      setField('timeSlot', null);
    }
  }, [form.timeSlot, isSlotDisabled]);

  // ── Validation ──────────────────────────────────────────────────────────────

  const validateStep = (s: Step): boolean => {
    const e: BookingErrors = {};

    if (s === 0) {
      if (!form.pet) e.pet = t('visits.errorSelectPet');
    } else if (s === 1) {
      if (!form.appointmentType) e.appointmentType = t('visits.errorChooseType');
      if (!form.service) e.service = t('visits.errorSelectService');
    } else if (s === 2) {
      if (!form.clinic) e.clinic = t('visits.errorSelectClinic');
    } else if (s === 3) {
      if (!form.date) e.date = t('visits.errorSelectDate');
      if (!form.timeSlot) e.timeSlot = t('visits.errorSelectTimeSlot');
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Navigation ──────────────────────────────────────────────────────────────

  const goNext = () => {
    if (!validateStep(step)) return;

    if (step === 3) {
      // Book the appointment
      const { pet, service, clinic, date, timeSlot } = form;
      if (!pet || !service || !clinic || !date || !timeSlot) return;

      const startsAt = buildStartsAt(date, timeSlot);

      const apptType: AppointmentType =
        clinic.kind === 'grooming' ? 'grooming' : 'vet';

      createAppointment(
        {
          petId:     pet.id,
          clinicId:  clinic.id,
          serviceId: service.id,
          type:      apptType,
          startsAt:  startsAt.toISOString(),
        },
        {
          onSuccess: (appt) => {
            // Instant local feedback: "Booking sent" (pending) or "Confirmed"
            // (auto-confirm clinics), with the satisfying chime.
            notifyBookingAction(appt.status === 'confirmed' ? 'confirmed' : 'sent', {
              service: service.name,
              pet: pet.name,
            });
            // Pay-now goes into the card flow. With the hold model this works for
            // pending bookings too: the card is HELD (not charged) and only
            // captured once the clinic confirms (released if they decline).
            if (form.paymentMethod === 'card' && canPayInApp) {
              router.replace(`/payment-result/${appt.id}?start=1` as Href);
            } else {
              setDone(true);
            }
          },
        },
      );
      return;
    }

    setForward(true);
    setStep((s) => (s + 1) as Step);
  };

  const goBack = () => {
    setForward(false);
    setStep((s) => (s - 1) as Step);
  };

  // Android hardware / gesture back steps through the wizard rather than tearing
  // down the whole flow: go to the previous step when there is one, else let the
  // default (close the screen) happen.
  React.useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!done && step > 0) {
        goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step, done]);

  // ── Animations ──────────────────────────────────────────────────────────────

  const enterAnim = forward
    ? FadeInRight.duration(260).springify()
    : FadeInLeft.duration(260).springify();

  const exitAnim = forward
    ? FadeOutLeft.duration(200)
    : FadeOutRight.duration(200);

  // ── Step 0: Select Pet ──────────────────────────────────────────────────────

  const renderStep0 = () => (
    <Animated.View
      key="step-pet"
      entering={enterAnim}
      exiting={exitAnim}
      style={styles.stepWrap}
    >
      <AppText variant="h3" style={styles.stepTitle}>
        {t('visits.selectPetTitle')}
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
        {t('visits.selectPetSubtitle')}
      </AppText>

      {errors.pet ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 12 }}
        >
          {errors.pet}
        </AppText>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.petRow}
      >
        {pets.map((pet) => {
          const isSelected = form.pet?.id === pet.id;
          const icon = SPECIES_ICON[pet.species] ?? 'paw-alt';
          const agePill = petAgePill(pet, t);

          return (
            <Pressable
              key={pet.id}
              onPress={() => setField('pet', pet)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.petCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderRadius: theme.radii.lg,
                  borderWidth: 2,
                  borderColor: isSelected
                    ? theme.colors.primary
                    : 'transparent',
                },
              ]}
            >
              {/* Photo / avatar */}
              <View style={styles.petPhotoWrap}>
                {pet.photoUrl ? (
                  <Image
                    source={{ uri: pet.photoUrl }}
                    style={styles.petPhoto}
                  />
                ) : (
                  <View
                    style={[
                      styles.petPhoto,
                      {
                        backgroundColor:
                          pet.colorHex ?? theme.colors.primarySoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <FontAwesome5 name={icon} size={28} color="#fff" />
                  </View>
                )}

                {/* Checkmark badge */}
                {isSelected && (
                  <View
                    style={[
                      styles.checkBadge,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  >
                    <Feather
                      name="check"
                      size={12}
                      color={theme.colors.textOnPrimary}
                    />
                  </View>
                )}
              </View>

              {/* Name */}
              <AppText
                variant="body"
                align="center"
                numberOfLines={1}
                style={[styles.petCardText, { fontWeight: '700' }]}
              >
                {pet.name}
              </AppText>

              {/* Breed */}
              {pet.breed ? (
                <AppText
                  variant="bodySm"
                  color="secondary"
                  align="center"
                  numberOfLines={1}
                  style={styles.petCardText}
                >
                  {pet.breed}
                </AppText>
              ) : null}

              {/* Age / gender pill */}
              {agePill ? (
                <View
                  style={[
                    styles.agePill,
                    {
                      backgroundColor: theme.colors.background,
                      borderColor: theme.colors.border,
                      borderRadius: theme.radii.pill,
                      maxWidth: 106,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    numberOfLines={1}
                    style={{ color: theme.colors.textSecondary }}
                  >
                    {agePill}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          );
        })}

        {/* Add Pet card */}
        <Pressable
          onPress={() => router.push('/add-pet' as unknown as Href)}
          accessibilityRole="button"
          accessibilityLabel={t('visits.addNewPet')}
          style={[
            styles.petCard,
            {
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radii.lg,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.petPhoto,
              {
                backgroundColor: theme.colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              },
            ]}
          >
            <Feather name="plus" size={28} color={theme.colors.primary} />
          </View>

          <AppText
            variant="body"
            align="center"
            style={[styles.petCardText, { fontWeight: '700' }]}
          >
            {t('visits.addPet')}
          </AppText>
          <AppText
            variant="caption"
            color="secondary"
            align="center"
            style={styles.petCardText}
          >
            {t('visits.addPetSubtitle')}
          </AppText>

          <View style={styles.addPetDecor}>
            <MyPetsIcon size={16} color={theme.colors.primarySoft} />
          </View>
        </Pressable>
      </ScrollView>

      {/* What's next banner */}
      {form.pet !== null && (
        <View
          style={[
            styles.whatsNextBanner,
            {
              backgroundColor: theme.colors.primarySoft,
              borderRadius: theme.radii.lg,
            },
          ]}
        >
          <BookCareIcon size={36} variant={theme.mode} />
          <View style={{ flex: 1 }}>
            <AppText
              variant="body"
              style={{ fontWeight: '700', marginBottom: 4 }}
            >
              {t('visits.whatsNext')}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              {t('visits.whatsNextBody', { name: form.pet.name })}
            </AppText>
          </View>
          <View style={styles.bannerDecor}>
            <MyPetsIcon size={18} color={theme.colors.primary} />
          </View>
        </View>
      )}
    </Animated.View>
  );

  // ── Step 1: Select Service ──────────────────────────────────────────────────

  const renderStep1 = () => (
    <Animated.View
      key="step-service"
      entering={enterAnim}
      exiting={exitAnim}
      style={styles.stepWrap}
    >
      <AppText variant="h3" style={styles.stepTitle}>
        {t('visits.typeAndService')}
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
        {t('visits.typeAndServiceSubtitle', { name: form.pet?.name ?? t('visits.yourPet') })}
      </AppText>

      {/* Type chips */}
      <View style={styles.typeChipRow}>
        {(['vet', 'grooming'] as AppointmentTypeSelection[]).map((typeOption) => {
          const active = form.appointmentType === typeOption;
          return (
            <Pressable
              key={typeOption}
              onPress={() => {
                setField('appointmentType', typeOption);
                setField('service', null); // reset service when type changes
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.typeChip,
                {
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surface,
                  borderColor: active
                    ? theme.colors.primary
                    : theme.colors.border,
                  borderRadius: theme.radii.lg,
                },
              ]}
            >
              <AppText
                variant="body"
                style={{
                  color: active
                    ? theme.colors.textOnPrimary
                    : theme.colors.textPrimary,
                  fontWeight: '600',
                }}
              >
                {typeOption === 'vet' ? t('visits.vet') : t('visits.grooming')}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {errors.appointmentType ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 8 }}
        >
          {errors.appointmentType}
        </AppText>
      ) : null}

      {/* Service list */}
      {availableServices.length > 0 ? (
        <View style={styles.serviceList}>
          {availableServices.map((svc) => {
            const isSelected = form.service?.id === svc.id;
            return (
              <Pressable
                key={svc.id}
                onPress={() => setField('service', svc)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.selectableWrap,
                  {
                    borderRadius: theme.radii.xl,
                    borderColor: isSelected ? theme.colors.primary : 'transparent',
                  },
                ]}
              >
                <Card padded style={styles.serviceCard}>
                  <AppText variant="body" style={{ fontWeight: '600' }}>
                    {svc.name}
                  </AppText>
                  <View style={styles.serviceMetaRow}>
                    <AppText variant="bodySm" color="secondary">
                      {t(svc.durationMin === 1 ? 'visits.minutes_one' : 'visits.minutes_other', { count: svc.durationMin })}
                    </AppText>
                    <AppText
                      variant="bodySm"
                      style={{ color: theme.colors.primary, fontWeight: '600' }}
                    >
                      {formatPrice(svc.priceCents, svc.currency)}
                    </AppText>
                  </View>
                </Card>
                {isSelected ? <SelectionBadge /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : form.appointmentType ? (
        <AppText
          variant="bodySm"
          color="secondary"
          style={{ marginTop: 12 }}
        >
          {t('booking.noServices')}
        </AppText>
      ) : null}

      {errors.service ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginTop: 8 }}
        >
          {errors.service}
        </AppText>
      ) : null}
    </Animated.View>
  );

  // ── Step 2: Select Clinic ───────────────────────────────────────────────────

  const renderStep2 = () => (
    <Animated.View
      key="step-clinic"
      entering={enterAnim}
      exiting={exitAnim}
      style={styles.stepWrap}
    >
      <AppText variant="h3" style={styles.stepTitle}>
        {t('visits.chooseClinicTitle')}
      </AppText>
      <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
        {t('visits.chooseClinicSubtitle')}
      </AppText>

      {errors.clinic ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 8 }}
        >
          {errors.clinic}
        </AppText>
      ) : null}

      {availableClinics.length > 3 ? (
        <ClinicFilterBar
          query={clinicQuery}
          onQueryChange={setClinicQuery}
          sort={clinicSort}
          onSortChange={setClinicSort}
        />
      ) : null}

      {displayedClinics.length === 0 ? (
        <AppText variant="bodySm" color="secondary" style={{ marginTop: 16, textAlign: 'center' }}>
          {t('visits.noClinicsMatch')}
        </AppText>
      ) : null}

      <View style={styles.clinicList}>
        {displayedClinics.map((clinic) => {
          const isSelected = form.clinic?.id === clinic.id;
          return (
            <Pressable
              key={clinic.id}
              onPress={() => setField('clinic', clinic)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.selectableWrap,
                {
                  borderRadius: theme.radii.xl,
                  borderColor: isSelected ? theme.colors.primary : 'transparent',
                },
              ]}
            >
              <ClinicCard
                clinic={clinic}
                onViewProfile={() =>
                  router.push({
                    pathname: '/clinic/[id]',
                    params: { id: clinic.id },
                  } as any)
                }
              />
              {isSelected ? <SelectionBadge /> : null}
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );

  // ── Step 3: Confirm ─────────────────────────────────────────────────────────

  const renderStep3 = () => {
    const { pet, service, clinic } = form;
    if (!pet || !service || !clinic) return null;

    return (
      <Animated.View
        key="step-confirm"
        entering={enterAnim}
        exiting={exitAnim}
        style={styles.stepWrap}
      >
        <AppText variant="h3" style={styles.stepTitle}>
          {t('visits.confirmBookingTitle')}
        </AppText>
        <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
          {t('visits.confirmBookingSubtitle')}
        </AppText>

        {/* Summary card */}
        <Card padded style={styles.summaryCard}>
          <SummaryRow label={t('visits.summaryPet')} value={`${pet.name} · ${cap(pet.species)}`} />
          <SummaryRow
            label={t('visits.summaryService')}
            value={`${service.name} (${t(service.durationMin === 1 ? 'visits.minutes_one' : 'visits.minutes_other', { count: service.durationMin })})`}
          />
          <SummaryRow
            label={t('visits.summaryPrice')}
            value={formatPrice(service.priceCents, service.currency)}
          />
          <SummaryRow label={t('visits.summaryClinic')} value={clinic.name} />
          <SummaryRow
            label={t('visits.summaryAddress')}
            value={`${clinic.addressLine}, ${clinic.city}`}
            last
          />
        </Card>

        {/* Date picker */}
        <DatePickerField
          label={t('booking.date')}
          value={form.date}
          onChange={(d) => setField('date', d)}
          minimumDate={new Date()}
          isDateDisabled={(d) => isClinicClosedOn(form.clinic?.openingHours, d)}
          placeholder={t('booking.selectDate')}
          style={styles.dateField}
        />
        {errors.date ? (
          <AppText
            variant="caption"
            style={{ color: theme.colors.danger, marginBottom: 8 }}
          >
            {errors.date}
          </AppText>
        ) : null}

        {/* Time slots */}
        <AppText variant="label" style={styles.timeLabel}>
          {t('booking.time')}
        </AppText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.timeSlotsRow}
        >
          {TIME_SLOTS.map((slot) => {
            const active = form.timeSlot === slot;
            const disabled = isSlotDisabled(slot);
            return (
              <Pressable
                key={slot}
                onPress={() => setField('timeSlot', slot)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ selected: active, disabled }}
                style={[
                  styles.timeSlotChip,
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
                  {slot}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
        {errors.timeSlot ? (
          <AppText
            variant="caption"
            style={{ color: theme.colors.danger, marginTop: 6 }}
          >
            {errors.timeSlot}
          </AppText>
        ) : null}

        {canPayInApp ? (
          <View style={{ marginTop: 22 }}>
            <AppText variant="label" style={{ marginBottom: 10 }}>{t('payment.methodTitle')}</AppText>
            {(['card', 'clinic'] as const).map((m) => {
              const active = form.paymentMethod === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setField('paymentMethod', m)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.payOption,
                    {
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                      backgroundColor: active ? theme.colors.primarySoft : theme.colors.card,
                    },
                  ]}
                >
                  <Feather name={m === 'card' ? 'credit-card' : 'home'} size={18} color={active ? theme.colors.primary : theme.colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <AppText variant="body" numberOfLines={1} style={{ fontWeight: '600' }}>
                      {m === 'card' ? t('payment.payInApp') : t('payment.payLater')}
                    </AppText>
                    <AppText variant="caption" color="secondary" numberOfLines={1}>
                      {m === 'card'
                        ? t('payment.payInAppHint', { amount: formatPrice(service.priceCents, service.currency) })
                        : t('payment.payLaterHint')}
                    </AppText>
                  </View>
                  <View style={[styles.payRadio, { borderColor: active ? theme.colors.primary : theme.colors.border }]}>
                    {active ? <View style={[styles.payRadioDot, { backgroundColor: theme.colors.primary }]} /> : null}
                  </View>
                </Pressable>
              );
            })}
            <AppText variant="caption" color="tertiary" style={{ marginTop: 8, textAlign: 'center' }}>
              {t('payment.securedByMangopay')}
            </AppText>
          </View>
        ) : null}
      </Animated.View>
    );
  };

  // ── Done state ──────────────────────────────────────────────────────────────

  const renderDone = () => {
    const icon = SPECIES_ICON[form.pet?.species ?? 'other'] ?? 'paw-alt';
    return (
      <Animated.View
        key="step-done"
        entering={FadeInRight.duration(300).springify()}
        style={styles.doneWrap}
      >
        <View
          style={[
            styles.doneIconCircle,
            {
              borderRadius: theme.radii.pill,
            },
          ]}
        >
          <FontAwesome5 name={icon} size={38} color={theme.colors.primary} />
        </View>

        <AppText variant="h2" align="center" style={styles.doneTitle}>
          {t('booking.booked')}
        </AppText>
        <AppText
          variant="bodySm"
          color="secondary"
          align="center"
          style={styles.doneSubtitle}
        >
          {t('visits.bookedSubtitle', {
            service: form.service?.name,
            pet: form.pet?.name,
            clinic: form.clinic?.name,
          })}
        </AppText>
      </Animated.View>
    );
  };

  // ── Footer buttons ──────────────────────────────────────────────────────────

  const renderFooter = () => {
    if (done) {
      return (
        <>
          <PrimaryButton
            label={t('visits.viewAppointments')}
            fullWidth
            onPress={() => router.replace('/(tabs)/appointments' as any)}
          />
          <SecondaryButton
            label={t('common.done')}
            fullWidth
            onPress={() => safeBack(router)}
          />
        </>
      );
    }

    const arrowIcon = (
      <ArrowRightIcon size={18} color={theme.colors.textOnPrimary} weight="bold" />
    );

    // First step: no previous step, so offer Continue + Cancel (exit the flow).
    if (step === 0) {
      return (
        <>
          <PrimaryButton
            label={t('common.continue')}
            fullWidth
            rightIcon={arrowIcon}
            onPress={goNext}
          />
          <Pressable
            onPress={() => safeBack(router)}
            accessibilityRole="button"
            style={styles.cancelBtn}
          >
            <AppText variant="body" color="secondary" align="center">
              {t('common.cancel')}
            </AppText>
          </Pressable>
        </>
      );
    }

    // Final step: Back to revise + Book. (Exit is still available via the header.)
    if (step === 3) {
      return (
        <>
          {bookingError ? (
            <AppText
              variant="bodySm"
              style={{ color: theme.colors.danger, textAlign: 'center', marginBottom: 8 }}
            >
              {bookingError}
            </AppText>
          ) : null}
          <View style={styles.footerRow}>
            <SecondaryButton
              label={t('common.back')}
              onPress={goBack}
              style={styles.backBtn}
            />
            <PrimaryButton
              label={t('visits.bookAppointment')}
              loading={isPending}
              onPress={goNext}
              style={styles.nextBtn}
            />
          </View>
        </>
      );
    }

    return (
      <View style={styles.footerRow}>
        <SecondaryButton
          label={t('common.back')}
          onPress={goBack}
          style={styles.backBtn}
        />
        <PrimaryButton
          label={t('common.continue')}
          rightIcon={arrowIcon}
          onPress={goNext}
          style={styles.nextBtn}
        />
      </View>
    );
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  const renderContent = () => {
    if (done) return renderDone();
    switch (step) {
      case 0: return renderStep0();
      case 1: return renderStep1();
      case 2: return renderStep2();
      case 3: return renderStep3();
    }
  };

  return (
    <ScreenContainer padded={false}>
      {/* Drag handle */}
      <View style={styles.handleWrap}>
        <View
          style={[styles.handle, { backgroundColor: theme.colors.border }]}
        />
      </View>

      {/* Header */}
      <View
        style={[styles.header, { paddingHorizontal: theme.spacing.lg }]}
      >
        {!done && step > 0 ? (
          <Pressable
            onPress={goBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <View
              style={[
                styles.closeBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
            >
              <Feather name="arrow-left" size={16} color={theme.colors.textSecondary} />
            </View>
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <AppText variant="h2" style={{ fontWeight: '700' }}>
            {t('booking.title')}
          </AppText>
          <AppText
            variant="bodySm"
            color="secondary"
            style={{ marginTop: 2 }}
          >
            {t('visits.bookHeaderSubtitle')}
          </AppText>
        </View>
        <Pressable
          onPress={() => safeBack(router)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <View
            style={[
              styles.closeBtn,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <XIcon size={16} color={theme.colors.textSecondary} weight="bold" />
          </View>
        </Pressable>
      </View>

      {/* Step progress */}
      {!done && (
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: 4 }}>
          <StepProgressBar steps={BOOKING_STEPS.map((s) => ({ ...s, label: t(s.label) }))} currentStep={step} />
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={16}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: theme.spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {renderContent()}
        </ScrollView>

        {/* Footer */}
        <View
          style={[
            styles.footer,
            {
              paddingHorizontal: theme.spacing.lg,
              borderTopColor: theme.colors.divider,
            },
          ]}
        >
          {renderFooter()}
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

// ── SummaryRow helper ─────────────────────────────────────────────────────────

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

interface SummaryRowProps {
  label: string;
  value: string;
  last?: boolean;
}

const SummaryRow: React.FC<SummaryRowProps> = ({ label, value, last }) => {
  const theme = useTheme();
  return (
    <View
      style={[
        summaryRowStyles.row,
        !last && {
          borderBottomWidth: theme.borderWidths.hairline,
          borderBottomColor: theme.colors.divider,
        },
      ]}
    >
      <AppText variant="bodySm" color="secondary" style={summaryRowStyles.label}>
        {label}
      </AppText>
      <AppText variant="bodySm" numberOfLines={2} style={summaryRowStyles.value}>
        {value}
      </AppText>
    </View>
  );
};

const summaryRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  label: {
    flex: 1,
  },
  value: {
    flex: 2,
    textAlign: 'right',
  },
});

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  handleWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 14,
    gap: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingTop: 8,
    paddingBottom: 40,
  },
  stepWrap: {
    paddingTop: 8,
  },
  stepTitle: {
    marginBottom: 4,
  },
  stepSubtitle: {
    marginBottom: 20,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: 12,
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
  // Pet step
  petRow: {
    gap: 12,
    paddingVertical: 8,
  },
  petCard: {
    alignItems: 'center',
    padding: 12,
    width: 130,
    gap: 6,
  },
  petPhotoWrap: {
    position: 'relative',
    width: 80,
    height: 80,
  },
  petPhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  checkBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  petCardText: {
    width: 106,
  },
  agePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  addPetDecor: {
    position: 'absolute',
    bottom: 10,
    right: 10,
  },
  whatsNextBanner: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
    padding: 14,
    marginTop: 16,
  },
  bannerDecor: {
    position: 'absolute',
    bottom: 12,
    right: 12,
  },
  // Service step
  typeChipRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  typeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderWidth: 1.5,
  },
  serviceList: {
    gap: 10,
  },
  serviceCard: {
    gap: 6,
  },
  serviceMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  // Clinic step
  clinicList: {
    gap: 12,
    marginTop: 14,
  },
  // Always-present transparent ring so selecting doesn't shift layout.
  selectableWrap: {
    borderWidth: 2,
  },
  // Playful "check sticker" that pops on the chosen card corner.
  selectionBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    zIndex: 2,
  },
  // Confirm step
  summaryCard: {
    marginBottom: 16,
  },
  dateField: {
    marginBottom: 4,
  },
  timeLabel: {
    marginBottom: 8,
    marginTop: 4,
  },
  timeSlotsRow: {
    gap: 8,
    paddingVertical: 4,
  },
  timeSlotChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
  },
  // Payment method selector
  payOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    marginBottom: 10,
  },
  payRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payRadioDot: { width: 10, height: 10, borderRadius: 5 },
  // Done state
  doneWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
    paddingBottom: 24,
  },
  doneIconCircle: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  doneTitle: {
    marginBottom: 10,
  },
  doneSubtitle: {
    paddingHorizontal: 16,
  },
});
