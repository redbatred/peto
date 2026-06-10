import React from 'react';
import { goBack as safeBack } from '@/lib/goBack';
import {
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
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { XIcon } from 'phosphor-react-native';
import { FontAwesome5 } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { StepProgressBar, StepConfig } from '@/components/navigation/StepProgressBar';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useTheme } from '@/theme';
import { useCreatePet } from './hooks/useCreatePet';
import { PetPhotoField } from './components/PetPhotoField';
import type { PetGender, PetSpecies } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

const STEP_ICONS: StepConfig[] = [
  { label: '', renderIcon: (c) => <FontAwesome5 name="paw" size={18} color={c} /> },
  { label: '', renderIcon: (c) => <FontAwesome5 name="clipboard-list" size={16} color={c} /> },
];

const STEP_LABEL_KEYS = ['pets.stepAbout', 'pets.stepDetails'];

type Step = 0 | 1 | 2; // 0=About, 1=Details, 2=Done

interface SpeciesOption {
  value: PetSpecies;
  labelKey: string;
  icon: string;
}

interface GenderOption {
  value: PetGender;
  labelKey: string;
}

const SPECIES_OPTIONS: SpeciesOption[] = [
  { value: 'dog',    labelKey: 'pets.speciesDog',    icon: 'dog' },
  { value: 'cat',    labelKey: 'pets.speciesCat',    icon: 'cat' },
  { value: 'bird',   labelKey: 'pets.speciesBird',   icon: 'dove' },
  { value: 'rabbit', labelKey: 'pets.speciesRabbit', icon: 'paw' },
  { value: 'other',  labelKey: 'pets.speciesOther',  icon: 'paw-alt' },
];

const GENDER_OPTIONS: GenderOption[] = [
  { value: 'male',    labelKey: 'pets.genderMale' },
  { value: 'female',  labelKey: 'pets.genderFemale' },
  { value: 'unknown', labelKey: 'pets.genderUnknown' },
];

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  name: string;
  species: PetSpecies | '';
  gender: PetGender;
  breed: string;
  birthDate?: Date;
  weightKg: string;
  photoUrl: string;
}

const DEFAULT_FORM: FormState = {
  name: '',
  species: '',
  gender: 'unknown',
  breed: '',
  birthDate: undefined,
  weightKg: '',
  photoUrl: '',
};

// ── Screen ────────────────────────────────────────────────────────────────────

export const AddPetScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { createPet, isPending, error: serverError } = useCreatePet();

  const stepLabels = React.useMemo<StepConfig[]>(
    () => STEP_ICONS.map((s, i) => ({ ...s, label: t(STEP_LABEL_KEYS[i]) })),
    [t],
  );
  const speciesOptions = React.useMemo(
    () => SPECIES_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey), icon: o.icon })),
    [t],
  );
  const genderOptions = React.useMemo(
    () => GENDER_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) })),
    [t],
  );

  const [step, setStep] = React.useState<Step>(0);
  const [forward, setForward] = React.useState(true);
  const [createdPetId, setCreatedPetId] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Partial<Record<keyof FormState, string>>>({});
  const [form, setForm] = React.useState<FormState>(DEFAULT_FORM);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // ── Validation ─────────────────────────────────────────────────────────────

  const validateStep0 = (): boolean => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) e.name = t('pets.errorNameRequired');
    if (!form.species) e.species = t('pets.errorSpeciesRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // ── Navigation ─────────────────────────────────────────────────────────────

  const goNext = () => {
    if (step === 0) {
      if (!validateStep0()) return;
      setForward(true);
      setStep(1);
      return;
    }

    if (step === 1) {
      const weightNum = parseFloat(form.weightKg);
      createPet(
        {
          name: form.name.trim(),
          species: form.species as PetSpecies,
          gender: form.gender,
          breed: form.breed.trim() || undefined,
          birthDate: form.birthDate?.toISOString(),
          weightKg: isNaN(weightNum) ? undefined : weightNum,
          photoUrl: form.photoUrl || undefined,
        },
        {
          onSuccess: (pet) => {
            setCreatedPetId(pet.id);
            setForward(true);
            setStep(2);
          },
        },
      );
      return;
    }
  };

  const goBack = () => {
    setForward(false);
    setStep((s) => (s - 1) as Step);
  };

  // ── Animations ─────────────────────────────────────────────────────────────

  const enterAnim = forward
    ? FadeInRight.duration(260).springify()
    : FadeInLeft.duration(260).springify();

  const exitAnim = forward
    ? FadeOutLeft.duration(200)
    : FadeOutRight.duration(200);

  // ── Species / Gender chips ─────────────────────────────────────────────────

  const ChipRow = <T extends string>({
    options,
    value,
    onChange,
    showIcon,
    error,
  }: {
    options: { value: T; label: string; icon?: string }[];
    value: T | '';
    onChange: (v: T) => void;
    showIcon?: boolean;
    error?: string;
  }) => (
    <View>
      {error ? (
        <AppText
          variant="caption"
          style={{ color: theme.colors.danger, marginBottom: 6 }}
        >
          {error}
        </AppText>
      ) : null}
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onChange(opt.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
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
              {showIcon && opt.icon ? (
                <FontAwesome5
                  name={opt.icon}
                  size={13}
                  color={
                    active
                      ? theme.colors.textOnPrimary
                      : theme.colors.textSecondary
                  }
                />
              ) : null}
              <AppText
                variant="bodySm"
                style={{
                  color: active
                    ? theme.colors.textOnPrimary
                    : theme.colors.textPrimary,
                  fontWeight: '600',
                }}
              >
                {opt.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  // ── Step content ───────────────────────────────────────────────────────────

  const renderContent = () => {
    if (step === 0) {
      return (
        <Animated.View
          key="step-about"
          entering={enterAnim}
          exiting={exitAnim}
          style={styles.stepWrap}
        >
          <AppText variant="h3" style={styles.stepTitle}>
            {t('pets.aboutYourPet')}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
            {t('pets.aboutYourPetSubtitle')}
          </AppText>

          <PetPhotoField
            uri={form.photoUrl || undefined}
            petName={form.name}
            onChange={(url) => setField('photoUrl', url)}
          />

          <TextInputField
            label={t('pets.petNameLabel')}
            placeholder={t('pets.petNamePlaceholder')}
            value={form.name}
            onChangeText={(v) => setField('name', v)}
            error={errors.name}
            autoCapitalize="words"
            returnKeyType="next"
            style={styles.field}
          />

          <AppText variant="label" style={styles.chipLabel}>
            {t('pets.speciesLabel')}
          </AppText>
          <ChipRow
            options={speciesOptions}
            value={form.species}
            onChange={(v) => setField('species', v)}
            showIcon
            error={errors.species}
          />

          <AppText variant="label" style={styles.chipLabel}>
            {t('pets.gender')}
          </AppText>
          <ChipRow
            options={genderOptions}
            value={form.gender}
            onChange={(v) => setField('gender', v)}
          />
        </Animated.View>
      );
    }

    if (step === 1) {
      return (
        <Animated.View
          key="step-details"
          entering={enterAnim}
          exiting={exitAnim}
          style={styles.stepWrap}
        >
          <AppText variant="h3" style={styles.stepTitle}>
            {t('pets.aBitMore')}
          </AppText>
          <AppText variant="bodySm" color="secondary" style={styles.stepSubtitle}>
            {t('pets.aBitMoreSubtitle')}
          </AppText>

          <TextInputField
            label={t('pets.breed')}
            placeholder={t('pets.breedPlaceholder')}
            value={form.breed}
            onChangeText={(v) => setField('breed', v)}
            autoCapitalize="words"
            returnKeyType="next"
            style={styles.field}
          />

          <DatePickerField
            label={t('pets.dateOfBirth')}
            value={form.birthDate}
            onChange={(d) => setField('birthDate', d)}
            maximumDate={new Date()}
            placeholder={t('pets.selectDate')}
            style={styles.field}
          />

          <TextInputField
            label={t('pets.weightLabel')}
            placeholder={t('pets.weightPlaceholder')}
            value={form.weightKg}
            onChangeText={(v) => setField('weightKg', v)}
            keyboardType="decimal-pad"
            returnKeyType="done"
            style={styles.field}
          />
        </Animated.View>
      );
    }

    // Step 2 - Done
    const species = SPECIES_OPTIONS.find((s) => s.value === form.species);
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
          <FontAwesome5
            name={species?.icon ?? 'paw'}
            size={38}
            color={theme.colors.primary}
          />
        </View>

        <AppText variant="h2" align="center" style={styles.doneTitle}>
          {t('pets.allSet', { name: form.name })}
        </AppText>
        <AppText
          variant="bodySm"
          color="secondary"
          align="center"
          style={styles.doneSubtitle}
        >
          {t('pets.allSetSubtitle')}
        </AppText>
      </Animated.View>
    );
  };

  // ── Footer buttons ─────────────────────────────────────────────────────────

  const renderFooter = () => {
    if (step === 2) {
      return (
        <>
          <PrimaryButton
            label={t('pets.viewProfile')}
            fullWidth
            onPress={() => {
              safeBack(router);
              if (createdPetId) {
                router.push({
                  pathname: '/pet/[id]',
                  params: { id: createdPetId },
                } as any);
              }
            }}
          />
          <SecondaryButton
            label={t('common.done')}
            fullWidth
            onPress={() => safeBack(router)}
          />
        </>
      );
    }

    return (
      <View style={styles.footerRow}>
        {step > 0 && (
          <SecondaryButton
            label={t('common.back')}
            onPress={goBack}
            style={styles.backBtn}
          />
        )}
        <PrimaryButton
          label={step === 1 ? t('pets.addPet') : t('common.next')}
          onPress={goNext}
          loading={step === 1 && isPending}
          style={styles.nextBtn}
          fullWidth={step === 0}
        />
      </View>
    );
  };

  // ── Server error (step 1 only) ─────────────────────────────────────────────

  const renderServerError = () =>
    step === 1 && serverError ? (
      <AppText variant="bodySm" style={styles.serverError}>{serverError}</AppText>
    ) : null;

  // ── Render ─────────────────────────────────────────────────────────────────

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
        style={[
          styles.header,
          { paddingHorizontal: theme.spacing.lg },
        ]}
      >
        <AppText variant="h3">{t('pets.addAPet')}</AppText>
        <Pressable
          onPress={() => safeBack(router)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <XIcon size={22} color={theme.colors.textSecondary} weight="bold" />
        </Pressable>
      </View>

      {/* Step progress */}
      {step < 2 && (
        <View style={{ paddingHorizontal: theme.spacing.lg, paddingBottom: 4 }}>
          <StepProgressBar steps={stepLabels} currentStep={step} />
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
          {renderServerError()}
          {renderFooter()}
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  serverError: {
    color: '#FF8A65',
    textAlign: 'center',
    marginBottom: 8,
    paddingHorizontal: 16,
  },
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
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
    marginBottom: 24,
  },
  field: {
    marginBottom: 20,
  },
  chipLabel: {
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1.5,
  },
  // Done step
  doneWrap: {
    alignItems: 'center',
    paddingTop: 48,
    paddingBottom: 16,
  },
  doneIconCircle: {
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  doneTitle: {
    marginBottom: 12,
  },
  doneSubtitle: {
    maxWidth: 270,
    textAlign: 'center',
  },
  // Footer
  footer: {
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  backBtn: {
    width: 88,
  },
  nextBtn: {
    flex: 1,
  },
});
