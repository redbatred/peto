import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeOutLeft,
  FadeOutRight,
} from 'react-native-reanimated';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { format } from 'date-fns';
import { ArrowRightIcon, CheckIcon, XIcon } from 'phosphor-react-native';
import { Feather } from '@expo/vector-icons';
import { FontAwesome5 } from '@expo/vector-icons';

import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { Card } from '@/components/cards/Card';
import { TextInputField } from '@/components/inputs/TextInputField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import {
  StepProgressBar,
  type StepConfig,
} from '@/components/navigation/StepProgressBar';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useCreateReminder } from './hooks/useCreateReminder';
import { ReminderSuccessModal } from './components/ReminderSuccessModal';
import type { Pet, ReminderKind } from '@/types';

// ── Types ─────────────────────────────────────────────────────────────────────

type ReminderForm = {
  pet: Pet | null;
  kind: ReminderKind | null;
  title: string;
  date: Date | undefined;
  notes: string;
};

type FormErrors = Partial<Record<'pet' | 'kind' | 'title' | 'date', string>>;

// ── Constants ─────────────────────────────────────────────────────────────────

const KIND_ICONS: Record<ReminderKind, React.ComponentProps<typeof Feather>['name']> = {
  vaccine:     'activity',
  medication:  'plus-circle',
  appointment: 'calendar',
  grooming:    'scissors',
  custom:      'bell',
};

const KIND_ORDER: ReminderKind[] = ['vaccine', 'medication', 'appointment', 'grooming', 'custom'];

const SPECIES_ICON: Record<string, string> = {
  dog:    'dog',
  cat:    'cat',
  bird:   'dove',
  rabbit: 'carrot',
  other:  'paw',
};

// ── SummaryRow ────────────────────────────────────────────────────────────────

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
        srStyles.row,
        !last && {
          borderBottomWidth: theme.borderWidths.hairline,
          borderBottomColor: theme.colors.divider,
        },
      ]}
    >
      <AppText variant="bodySm" color="secondary" style={srStyles.label}>
        {label}
      </AppText>
      <AppText variant="bodySm" numberOfLines={2} style={srStyles.value}>
        {value}
      </AppText>
    </View>
  );
};

const srStyles = StyleSheet.create({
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

// ── Screen ────────────────────────────────────────────────────────────────────

export const AddReminderScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { pets } = usePets();
  const { createReminder, isPending } = useCreateReminder();
  const { petId } = useLocalSearchParams<{ petId?: string }>();

  const REMINDER_STEPS: StepConfig[] = [
    { label: t('care.stepAbout'),    renderIcon: (c) => <FontAwesome5 name="paw" size={18} color={c} /> },
    { label: t('care.stepSchedule'), renderIcon: (c) => <Feather name="calendar" size={20} color={c} /> },
  ];

  const KIND_OPTIONS: {
    kind: ReminderKind;
    label: string;
    icon: React.ComponentProps<typeof Feather>['name'];
  }[] = KIND_ORDER.map((kind) => ({
    kind,
    label: t(`care.kind_${kind}`),
    icon: KIND_ICONS[kind],
  }));

  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [form, setForm] = useState<ReminderForm>(() => ({
    pet:   petId ? (pets.find((p) => p.id === petId) ?? null) : null,
    kind:  null,
    title: '',
    date:  undefined,
    notes: '',
  }));

  const setField = <K extends keyof ReminderForm>(key: K, value: ReminderForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const goTo = useCallback(
    (next: number) => {
      setForward(next > step);
      setStep(next);
    },
    [step],
  );

  const enterAnim = forward
    ? FadeInRight.delay(0).duration(350).springify()
    : FadeInLeft.delay(0).duration(350).springify();

  const exitAnim = forward
    ? FadeOutLeft.delay(0).duration(350).springify()
    : FadeOutRight.delay(0).duration(350).springify();

  const handleContinue = () => {
    if (step === 0) {
      const newErrors: FormErrors = {};
      if (!form.pet)   newErrors.pet  = t('care.errorSelectPet');
      if (!form.kind)  newErrors.kind = t('care.errorSelectReminderType');
      if (!form.title.trim()) newErrors.title = t('care.errorEnterTitle');
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }
      goTo(1);
    } else if (step === 1) {
      if (!form.date) {
        setErrors({ date: t('care.errorSelectDueDate') });
        return;
      }
      createReminder(
        {
          petId: form.pet!.id,
          kind:  form.kind!,
          title: form.title.trim(),
          dueAt: form.date!.toISOString(),
          notes: form.notes.trim() || undefined,
        },
        { onSuccess: () => setSaved(true) },
      );
    }
  };

  // ── Step 0 ─────────────────────────────────────────────────────────────────

  const renderStep0 = () => (
    <Animated.View key="step-about" entering={enterAnim} exiting={exitAnim}>
      {/* Section label */}
      <AppText variant="h3" style={styles.sectionTitle}>
        {t('care.selectPet')}
      </AppText>

      {/* Pet picker */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingVertical: 8 }}
      >
        {pets.map((pet) => {
          const isSelected = form.pet?.id === pet.id;
          return (
            <Pressable
              key={pet.id}
              onPress={() => setField('pet', pet)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.petCard,
                {
                  borderRadius: theme.radii.lg,
                  borderWidth: isSelected ? 2 : 1,
                  borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                  backgroundColor: isSelected
                    ? theme.colors.primarySoft
                    : theme.colors.surface,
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
                        backgroundColor: pet.colorHex ?? theme.colors.primarySoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <FontAwesome5
                      name={SPECIES_ICON[pet.species] ?? 'paw'}
                      size={28}
                      color="#fff"
                    />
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

              <AppText
                variant="body"
                align="center"
                numberOfLines={1}
                style={[styles.petCardText, { fontWeight: '700' }]}
              >
                {pet.name}
              </AppText>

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
            </Pressable>
          );
        })}
      </ScrollView>

      {errors.pet ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 8 }}
        >
          {errors.pet}
        </AppText>
      ) : null}

      {/* Kind chips */}
      <AppText variant="h3" style={[styles.sectionTitle, { marginTop: 20 }]}>
        {t('care.reminderType')}
      </AppText>
      <View style={styles.kindChipRow}>
        {KIND_OPTIONS.map(({ kind, label, icon }) => {
          const active = form.kind === kind;
          return (
            <Pressable
              key={kind}
              onPress={() => setField('kind', kind)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.kindChip,
                {
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surface,
                  borderRadius: theme.radii.pill,
                  borderWidth: active ? 0 : 1,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Feather
                name={icon}
                size={14}
                color={active ? theme.colors.textOnPrimary : theme.colors.textSecondary}
              />
              <AppText
                variant="bodySm"
                style={{
                  color: active
                    ? theme.colors.textOnPrimary
                    : theme.colors.textSecondary,
                }}
              >
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {errors.kind ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 8 }}
        >
          {errors.kind}
        </AppText>
      ) : null}

      {/* Title */}
      <AppText variant="h3" style={[styles.sectionTitle, { marginTop: 20 }]}>
        {t('care.title')}
      </AppText>
      <TextInputField
        label={t('care.title')}
        placeholder={t('care.titlePlaceholder')}
        value={form.title}
        onChangeText={(t) => setField('title', t)}
        error={errors.title}
      />
    </Animated.View>
  );

  // ── Step 1 ─────────────────────────────────────────────────────────────────

  const kindLabel =
    KIND_OPTIONS.find((o) => o.kind === form.kind)?.label ?? '-';

  const renderStep1 = () => (
    <Animated.View key="step-schedule" entering={enterAnim} exiting={exitAnim}>
      <DatePickerField
        label={t('care.dueDate')}
        value={form.date}
        onChange={(d) => setField('date', d)}
        minimumDate={new Date()}
        placeholder={t('booking.selectDate')}
        style={styles.fieldSpacing}
      />
      {errors.date ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 8 }}
        >
          {errors.date}
        </AppText>
      ) : null}

      <TextAreaField
        label={t('care.notesOptional')}
        placeholder={t('care.notesPlaceholder')}
        value={form.notes}
        onChangeText={(v) => setField('notes', v)}
        style={styles.fieldSpacing}
      />

      <Card padded style={styles.summaryCard}>
        <SummaryRow label={t('care.summaryPet')} value={form.pet?.name ?? '-'} />
        <SummaryRow label={t('care.reminderType')} value={kindLabel} />
        <SummaryRow label={t('care.title')} value={form.title || '-'} />
        <SummaryRow
          label={t('care.summaryDue')}
          value={form.date ? format(form.date, 'dd MMM yyyy') : '-'}
          last
        />
      </Card>
    </Animated.View>
  );

  // ── Footer ─────────────────────────────────────────────────────────────────

  const renderFooter = () => {
    if (step === 0) {
      return (
        <>
          <PrimaryButton
            label={t('common.continue')}
            fullWidth
            rightIcon={
              <ArrowRightIcon size={18} color={theme.colors.textOnPrimary} />
            }
            onPress={handleContinue}
          />
          <Pressable onPress={() => goBack(router)} accessibilityRole="button">
            <AppText variant="body" color="secondary" align="center">
              {t('common.cancel')}
            </AppText>
          </Pressable>
        </>
      );
    }
    return (
      <View style={styles.footerRow}>
        <SecondaryButton
          label={t('common.back')}
          style={{ flex: 1 }}
          onPress={() => goTo(0)}
        />
        <PrimaryButton
          label={t('common.save')}
          style={{ flex: 2 }}
          loading={isPending}
          rightIcon={
            <CheckIcon size={18} color={theme.colors.textOnPrimary} />
          }
          onPress={handleContinue}
        />
      </View>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      // Android shows this modal full-screen, so pad the status bar; on iOS the
      // modal is a sheet that already sits below it.
      style={{ flex: 1, paddingTop: Platform.OS === 'android' ? insets.top : 0 }}
      behavior="padding"
    >
      {/* Drag handle */}
      <View
        style={[styles.handle, { backgroundColor: theme.colors.divider }]}
      />

      {/* Header */}
      <View
        style={[
          styles.headerRow,
          { paddingHorizontal: theme.spacing.lg },
        ]}
      >
        <View style={{ flex: 1 }}>
          <AppText variant="h2">{t('care.addReminder')}</AppText>
          <AppText variant="bodySm" color="secondary">
            {t('care.addReminderSubtitle')}
          </AppText>
        </View>
        <Pressable
          onPress={() => goBack(router)}
          accessibilityRole="button"
          style={[
            styles.closeBtn,
            { borderColor: theme.colors.border },
          ]}
        >
          <XIcon size={18} color={theme.colors.textSecondary} />
        </Pressable>
      </View>

      {/* Step progress */}
      {!saved && (
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: 8 }}>
          <StepProgressBar steps={REMINDER_STEPS} currentStep={step} />
        </View>
      )}

      {/* Content */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingBottom: 24,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {step === 0 ? renderStep0() : renderStep1()}
      </ScrollView>

      {/* Footer */}
      <View
        style={[
          styles.footer,
          {
            paddingHorizontal: theme.spacing.lg,
            paddingBottom: insets.bottom + 16,
            borderTopColor: theme.colors.divider,
          },
        ]}
      >
        {renderFooter()}
      </View>
      <ReminderSuccessModal visible={saved} onDone={() => goBack(router)} />
    </KeyboardAvoidingView>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingBottom: 12,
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
  footer: {
    paddingTop: 12,
    paddingBottom: 32,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
  },
  sectionTitle: {
    marginBottom: 10,
  },
  petCard: {
    width: 130,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  petPhotoWrap: {
    position: 'relative',
  },
  petPhoto: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  checkBadge: {
    position: 'absolute',
    bottom: 0,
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
  kindChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  kindChip: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  fieldSpacing: {
    marginBottom: 16,
  },
  summaryCard: {
    marginTop: 8,
  },
});
