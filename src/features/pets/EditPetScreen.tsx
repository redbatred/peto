import React from 'react';
import { goBack } from '@/lib/goBack';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { XIcon } from 'phosphor-react-native';
import { FontAwesome5 } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { IconButton } from '@/components/buttons/IconButton';
import { useTheme } from '@/theme';
import { usePets } from '@/store/PetsContext';
import { useUpdatePet } from './hooks/useUpdatePet';
import { PetPhotoField } from './components/PetPhotoField';
import type { PetGender, PetSpecies } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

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
  microchipId: string;
  photoUrl: string;
  notes: string;
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface EditPetScreenProps {
  petId: string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const EditPetScreen: React.FC<EditPetScreenProps> = ({ petId }) => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { pets } = usePets();
  const { updatePet, isPending, error: serverError } = useUpdatePet();

  const pet = pets.find((p) => p.id === petId);

  const speciesOptions = React.useMemo(
    () => SPECIES_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey), icon: o.icon })),
    [t],
  );
  const genderOptions = React.useMemo(
    () => GENDER_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) })),
    [t],
  );

  const [form, setForm] = React.useState<FormState>(() => ({
    name: pet?.name ?? '',
    species: pet?.species ?? '',
    gender: pet?.gender ?? 'unknown',
    breed: pet?.breed ?? '',
    birthDate: pet?.birthDate ? new Date(pet.birthDate) : undefined,
    weightKg: pet?.weightKg != null ? String(pet.weightKg) : '',
    microchipId: pet?.microchipId ?? '',
    photoUrl: pet?.photoUrl ?? '',
    notes: pet?.notes ?? '',
  }));

  const [errors, setErrors] = React.useState<Partial<Record<keyof FormState, string>>>({});

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) e.name = t('pets.errorNameRequired');
    if (!form.species) e.species = t('pets.errorSpeciesRequired');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    const weightNum = parseFloat(form.weightKg);
    updatePet(
      {
        id: petId,
        name: form.name.trim(),
        species: form.species as PetSpecies,
        gender: form.gender,
        breed: form.breed.trim() || undefined,
        birthDate: form.birthDate?.toISOString(),
        weightKg: isNaN(weightNum) ? undefined : weightNum,
        microchipId: form.microchipId.trim() || undefined,
        photoUrl: form.photoUrl || undefined,
        notes: form.notes.trim() || undefined,
      },
      { onSuccess: () => goBack(router) },
    );
  };

  // ── ChipRow ────────────────────────────────────────────────────────────────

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

  // ── Not found ─────────────────────────────────────────────────────────────

  if (!pet) {
    return (
      <ScreenContainer padded>
        <Header title={t('pets.editPet')} onBack={() => goBack(router)} />
        <AppText variant="body" color="secondary" align="center">
          {t('pets.petNotFound')}
        </AppText>
      </ScreenContainer>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer padded={false}>
      {/* Drag handle */}
      <View style={styles.handleWrap}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
      </View>

      {/* Header */}
      <Animated.View entering={FadeInDown.delay(0).duration(300).springify()}>
        <Header
          title={t('pets.editNamed', { name: pet.name })}
          style={{ paddingHorizontal: theme.spacing.lg }}
          rightSlot={
            <IconButton
              icon={<XIcon size={20} color={theme.colors.textPrimary} />}
              variant="ghost"
              size="sm"
              tone="neutral"
              accessibilityLabel={t('common.close')}
              onPress={() => goBack(router)}
            />
          }
        />
      </Animated.View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: theme.spacing.lg },
          ]}
        >
          <Animated.View
            entering={FadeInDown.delay(60).duration(350).springify()}
            style={styles.fields}
          >
            {/* Photo */}
            <PetPhotoField
              uri={form.photoUrl || undefined}
              petName={form.name}
              onChange={(url) => setField('photoUrl', url)}
            />

            {/* Name */}
            <TextInputField
              label={t('pets.petNameLabel')}
              placeholder={t('pets.petNamePlaceholder')}
              value={form.name}
              onChangeText={(v) => setField('name', v)}
              error={errors.name}
              autoCapitalize="words"
              returnKeyType="next"
            />

            {/* Species */}
            <View>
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
            </View>

            {/* Gender */}
            <View>
              <AppText variant="label" style={styles.chipLabel}>
                {t('pets.gender')}
              </AppText>
              <ChipRow
                options={genderOptions}
                value={form.gender}
                onChange={(v) => setField('gender', v)}
              />
            </View>

            {/* Breed */}
            <TextInputField
              label={t('pets.breed')}
              placeholder={t('pets.breedPlaceholder')}
              value={form.breed}
              onChangeText={(v) => setField('breed', v)}
              autoCapitalize="words"
              returnKeyType="next"
            />

            {/* Date of birth */}
            <DatePickerField
              label={t('pets.dateOfBirth')}
              value={form.birthDate}
              onChange={(d) => setField('birthDate', d)}
              maximumDate={new Date()}
              placeholder={t('pets.selectDate')}
            />

            {/* Weight */}
            <TextInputField
              label={t('pets.weightLabel')}
              placeholder={t('pets.weightPlaceholder')}
              value={form.weightKg}
              onChangeText={(v) => setField('weightKg', v)}
              keyboardType="decimal-pad"
              returnKeyType="done"
            />

            {/* Microchip ID */}
            <TextInputField
              label={t('pets.microchipLabel')}
              placeholder={t('pets.microchipPlaceholder')}
              value={form.microchipId}
              onChangeText={(v) => setField('microchipId', v)}
              autoCapitalize="none"
              keyboardType="number-pad"
              returnKeyType="next"
            />

            {/* Notes */}
            <TextAreaField
              label={t('pets.notes')}
              value={form.notes}
              onChangeText={(v) => setField('notes', v)}
              placeholder={t('pets.notesPlaceholder')}
            />

            {/* Footer */}
            <View style={styles.footer}>
              {serverError ? (
                <AppText variant="bodySm" style={styles.serverError}>{serverError}</AppText>
              ) : null}
              <PrimaryButton
                label={t('pets.saveChanges')}
                fullWidth
                loading={isPending}
                onPress={handleSave}
              />
              <SecondaryButton
                label={t('common.cancel')}
                fullWidth
                onPress={() => goBack(router)}
              />
            </View>
          </Animated.View>
        </ScrollView>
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
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  scroll: {
    paddingBottom: 40,
  },
  fields: {
    gap: 20,
    paddingTop: 8,
  },
  chipLabel: {
    marginBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  footer: {
    gap: 12,
    marginTop: 8,
    paddingBottom: 8,
  },
});
