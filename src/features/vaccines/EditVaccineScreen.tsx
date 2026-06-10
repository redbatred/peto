import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { DangerButton } from '@/components/buttons/DangerButton';
import { IconButton } from '@/components/buttons/IconButton';
import { useTheme } from '@/theme';
import { useVaccines } from './hooks/useVaccines';
import { useUpdateVaccine } from './hooks/useUpdateVaccine';
import { useDeleteVaccine } from './hooks/useDeleteVaccine';
import { DeleteVaccineModal } from './components/DeleteVaccineModal';
import type { VaccineStatus } from '@/types';

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  name:           string;
  status:         VaccineStatus;
  administeredAt?: Date;
  dueAt?:          Date;
  clinicName:      string;
  batchNumber:     string;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const EditVaccineScreen: React.FC = () => {
  const { t }  = useTranslation();
  const theme  = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const STATUS_OPTIONS: { value: VaccineStatus; label: string }[] = [
    { value: 'upcoming',  label: t('care.statusUpcoming')  },
    { value: 'completed', label: t('care.statusCompleted') },
    { value: 'overdue',   label: t('care.statusOverdue')   },
  ];

  const { vaccines }                                    = useVaccines();
  const { updateVaccine, isPending: saving, error: serverError } = useUpdateVaccine();
  const { deleteVaccine, isPending: deleting }          = useDeleteVaccine();

  const vaccine = vaccines.find((v) => v.id === id);

  useEffect(() => {
    if (!vaccine) goBack(router);
  }, [vaccine, router]);

  const [form, setForm] = useState<FormState>(() => ({
    name:           vaccine?.name           ?? '',
    status:         vaccine?.status         ?? 'upcoming',
    administeredAt: vaccine?.administeredAt ? new Date(vaccine.administeredAt) : undefined,
    dueAt:          vaccine?.dueAt          ? new Date(vaccine.dueAt)          : undefined,
    clinicName:     '',
    batchNumber:    vaccine?.batchNumber    ?? '',
  }));

  const [errors,     setErrors]     = useState<Partial<Record<keyof FormState, string>>>({});
  const [showDelete, setShowDelete] = useState(false);

  if (!vaccine) return null;

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) {
      e.name = t('care.errorVaccineNameRequired');
    }
    if (form.status === 'completed' && !form.administeredAt) {
      e.administeredAt = t('care.errorDateGivenRequired');
    }
    if (form.status !== 'completed' && !form.dueAt) {
      e.dueAt = t('care.errorDueDateRequired');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    updateVaccine(
      {
        id: vaccine.id,
        name:           form.name.trim(),
        status:         form.status,
        administeredAt: form.status === 'completed' ? form.administeredAt?.toISOString() : undefined,
        dueAt:          form.status !== 'completed'  ? form.dueAt?.toISOString()          : undefined,
        batchNumber:    form.batchNumber.trim() || undefined,
      },
      { onSuccess: () => goBack(router) },
    );
  };

  const handleConfirmDelete = () => {
    deleteVaccine(vaccine.id, {
      onSuccess: () => {
        setShowDelete(false);
        goBack(router);
      },
    });
  };

  // ── ChipRow ────────────────────────────────────────────────────────────────

  const ChipRow = <T extends string>({
    options,
    value,
    onChange,
  }: {
    options: { value: T; label: string }[];
    value: T;
    onChange: (v: T) => void;
  }) => (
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
                backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                borderColor:     active ? theme.colors.primary : theme.colors.border,
                borderRadius:    theme.radii.lg,
              },
            ]}
          >
            <AppText
              variant="bodySm"
              style={{
                color:      active ? theme.colors.textOnPrimary : theme.colors.textPrimary,
                fontWeight: '600',
              }}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );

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
          title={t('care.editVaccine')}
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
            {/* Vaccine name */}
            <TextInputField
              label={t('care.vaccineNameLabel')}
              placeholder={t('care.vaccineNamePlaceholder')}
              value={form.name}
              onChangeText={(v) => setField('name', v)}
              error={errors.name}
              autoCapitalize="words"
              returnKeyType="next"
            />

            {/* Status chips */}
            <View>
              <AppText variant="label" style={styles.chipLabel}>
                {t('care.status')}
              </AppText>
              <ChipRow
                options={STATUS_OPTIONS}
                value={form.status}
                onChange={(v) => setField('status', v)}
              />
            </View>

            {/* Date given - only when completed */}
            {form.status === 'completed' && (
              <DatePickerField
                label={t('care.dateGivenLabel')}
                value={form.administeredAt}
                onChange={(d) => setField('administeredAt', d)}
                maximumDate={new Date()}
                placeholder={t('booking.selectDate')}
                error={errors.administeredAt}
              />
            )}

            {/* Due date - only when upcoming / overdue */}
            {form.status !== 'completed' && (
              <DatePickerField
                label={t('care.dueDateLabel')}
                value={form.dueAt}
                onChange={(d) => setField('dueAt', d)}
                placeholder={t('booking.selectDate')}
                error={errors.dueAt}
              />
            )}

            {/* Clinic / Vet */}
            <TextInputField
              label={t('care.clinicVet')}
              placeholder={t('care.clinicVetPlaceholder')}
              value={form.clinicName}
              onChangeText={(v) => setField('clinicName', v)}
              autoCapitalize="words"
              returnKeyType="next"
            />

            {/* Batch number */}
            <TextInputField
              label={t('care.batchNumber')}
              placeholder={t('care.batchNumberPlaceholder')}
              value={form.batchNumber}
              onChangeText={(v) => setField('batchNumber', v)}
              autoCapitalize="characters"
              returnKeyType="done"
            />

            {/* Footer */}
            <View style={styles.footer}>
              {serverError ? (
                <AppText variant="bodySm" style={{ color: theme.colors.danger, textAlign: 'center' }}>
                  {serverError}
                </AppText>
              ) : null}
              <PrimaryButton
                label={t('care.saveChanges')}
                fullWidth
                loading={saving}
                onPress={handleSave}
              />
              <SecondaryButton
                label={t('common.cancel')}
                fullWidth
                onPress={() => goBack(router)}
              />
              <DangerButton
                label={t('care.deleteVaccine')}
                fullWidth
                onPress={() => setShowDelete(true)}
              />
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DeleteVaccineModal
        visible={showDelete}
        vaccineName={vaccine.name}
        onKeep={() => setShowDelete(false)}
        onConfirm={handleConfirmDelete}
        isSubmitting={deleting}
      />
    </ScreenContainer>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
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
