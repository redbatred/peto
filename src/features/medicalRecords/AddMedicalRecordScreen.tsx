import React from 'react';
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
import { useRouter } from 'expo-router';
import { CheckIcon, XIcon } from 'phosphor-react-native';
import { Feather } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { useTheme } from '@/theme';
import { useCreateMedicalRecord } from './hooks/useCreateMedicalRecord';
import type { MedicalRecordKind } from '@/types';

// ── Constants ─────────────────────────────────────────────────────────────────

interface KindOption {
  kind: MedicalRecordKind;
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
}

const KIND_ICONS: Record<MedicalRecordKind, React.ComponentProps<typeof Feather>['name']> = {
  checkup:     'activity',
  vaccination: 'shield',
  surgery:     'tool',
  dental:      'smile',
  deworming:   'refresh-cw',
  allergy:     'alert-circle',
  medication:  'plus-circle',
  other:       'file-text',
};

const KIND_ORDER: MedicalRecordKind[] = [
  'checkup', 'vaccination', 'surgery', 'dental', 'deworming', 'allergy', 'medication', 'other',
];

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  kind:    MedicalRecordKind | null;
  title:   string;
  date:    Date | undefined;
  vetName: string;
  summary: string;
}

const DEFAULT_FORM: FormState = {
  kind:    null,
  title:   '',
  date:    undefined,
  vetName: '',
  summary: '',
};

// ── Screen ────────────────────────────────────────────────────────────────────

interface AddMedicalRecordScreenProps {
  petId: string;
}

export const AddMedicalRecordScreen: React.FC<AddMedicalRecordScreenProps> = ({ petId }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { createRecord, isPending, error: serverError } = useCreateMedicalRecord();

  const KIND_OPTIONS: KindOption[] = KIND_ORDER.map((kind) => ({
    kind,
    label: t(`care.recordKind_${kind}`),
    icon: KIND_ICONS[kind],
  }));

  const [form, setForm] = React.useState<FormState>(DEFAULT_FORM);
  const [errors, setErrors] = React.useState<Partial<Record<'kind' | 'title' | 'date', string>>>({});
  const [saved, setSaved] = React.useState(false);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.kind)        e.kind  = t('care.errorChooseRecordType');
    if (!form.title.trim()) e.title = t('care.errorTitleRequired');
    if (!form.date)        e.date  = t('care.errorSelectDate');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    createRecord(
      {
        petId,
        kind:    form.kind!,
        title:   form.title.trim(),
        date:    form.date!.toISOString(),
        vetName: form.vetName.trim() || undefined,
        summary: form.summary.trim() || undefined,
      },
      { onSuccess: () => setSaved(true) },
    );
  };

  const handleAddAnother = () => {
    setForm(DEFAULT_FORM);
    setErrors({});
    setSaved(false);
  };

  // ── Saved state ────────────────────────────────────────────────────────────

  if (saved) {
    return (
      <ScreenContainer padded={false}>
        <View style={styles.handleWrap}>
          <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
        </View>
        <Animated.View
          entering={FadeInDown.duration(300).springify()}
          style={styles.savedWrap}
        >
          <View
            style={[
              styles.savedIcon,
              { borderRadius: theme.radii.pill },
            ]}
          >
            <CheckIcon size={36} color={theme.colors.primary} weight="bold" />
          </View>
          <AppText variant="h2" align="center" style={styles.savedTitle}>
            {t('care.recordSaved')}
          </AppText>
          <AppText variant="bodySm" color="secondary" align="center" style={styles.savedSubtitle}>
            {t('care.recordSavedDesc')}
          </AppText>
          <View style={styles.savedActions}>
            <PrimaryButton label={t('care.addAnother')} fullWidth onPress={handleAddAnother} />
            <SecondaryButton label={t('common.done')} fullWidth onPress={() => goBack(router)} />
          </View>
        </Animated.View>
      </ScreenContainer>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer padded={false}>
      {/* Drag handle */}
      <View style={styles.handleWrap}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
      </View>

      {/* Header */}
      <View style={[styles.header, { paddingHorizontal: theme.spacing.lg }]}>
        <AppText variant="h3">{t('care.addMedicalRecord')}</AppText>
        <Pressable
          onPress={() => goBack(router)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <XIcon size={22} color={theme.colors.textSecondary} weight="bold" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={16}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: theme.spacing.lg }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Kind chips */}
          <AppText variant="label" style={styles.sectionLabel}>
            {t('care.typeLabel')}
          </AppText>
          {errors.kind ? (
            <AppText variant="caption" style={{ color: theme.colors.danger, marginBottom: 6 }}>
              {errors.kind}
            </AppText>
          ) : null}
          <View style={styles.chipGrid}>
            {KIND_OPTIONS.map((opt) => {
              const active = form.kind === opt.kind;
              return (
                <Pressable
                  key={opt.kind}
                  onPress={() => setField('kind', opt.kind)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.colors.primary : theme.colors.surface,
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                      borderRadius: theme.radii.lg,
                    },
                  ]}
                >
                  <Feather
                    name={opt.icon}
                    size={14}
                    color={active ? theme.colors.textOnPrimary : theme.colors.textSecondary}
                  />
                  <AppText
                    variant="bodySm"
                    style={{
                      color: active ? theme.colors.textOnPrimary : theme.colors.textPrimary,
                      fontWeight: '600',
                      marginLeft: 6,
                    }}
                  >
                    {opt.label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          <TextInputField
            label={t('care.titleLabel')}
            placeholder={t('care.recordTitlePlaceholder')}
            value={form.title}
            onChangeText={(v) => setField('title', v)}
            error={errors.title}
            autoCapitalize="sentences"
            returnKeyType="next"
            style={styles.field}
          />

          <DatePickerField
            label={t('care.dateLabel')}
            value={form.date}
            onChange={(d) => setField('date', d)}
            maximumDate={new Date()}
            placeholder={t('booking.selectDate')}
            style={styles.field}
          />
          {errors.date ? (
            <AppText variant="caption" style={{ color: theme.colors.danger, marginBottom: 8 }}>
              {errors.date}
            </AppText>
          ) : null}

          <TextInputField
            label={t('care.vetClinic')}
            placeholder={t('care.vetClinicPlaceholder')}
            value={form.vetName}
            onChangeText={(v) => setField('vetName', v)}
            autoCapitalize="words"
            returnKeyType="next"
            style={styles.field}
          />

          <TextAreaField
            label={t('care.notes')}
            placeholder={t('care.notesAdditionalPlaceholder')}
            value={form.summary}
            onChangeText={(v) => setField('summary', v)}
            maxLength={500}
            style={styles.field}
          />
        </ScrollView>

        {/* Footer */}
        <View
          style={[
            styles.footer,
            { paddingHorizontal: theme.spacing.lg, borderTopColor: theme.colors.divider },
          ]}
        >
          {serverError ? (
            <AppText variant="bodySm" style={styles.serverError}>{serverError}</AppText>
          ) : null}
          <PrimaryButton
            label={t('care.saveRecord')}
            fullWidth
            loading={isPending}
            onPress={handleSubmit}
          />
        </View>
      </KeyboardAvoidingView>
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
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 16,
  },
  scroll: {
    paddingTop: 4,
    paddingBottom: 24,
  },
  sectionLabel: {
    marginBottom: 10,
    marginTop: 8,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  field: {
    marginBottom: 16,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    gap: 8,
  },
  serverError: {
    color: '#FF8A65',
    textAlign: 'center',
    marginBottom: 4,
  },
  // Saved state
  savedWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  savedIcon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  savedTitle: {
    marginTop: 4,
  },
  savedSubtitle: {
    marginBottom: 8,
  },
  savedActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
});
