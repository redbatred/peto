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
import { Feather } from '@expo/vector-icons';

import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { Header } from '@/components/layout/Header';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { TextAreaField } from '@/components/inputs/TextAreaField';
import { DatePickerField } from '@/components/inputs/DatePickerField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { DangerButton } from '@/components/buttons/DangerButton';
import { IconButton } from '@/components/buttons/IconButton';
import { useTheme } from '@/theme';
import { useMedicalRecords } from '@/store/MedicalRecordsContext';
import { useUpdateMedicalRecord } from './hooks/useUpdateMedicalRecord';
import { useDeleteMedicalRecord } from './hooks/useDeleteMedicalRecord';
import { DeleteMedicalRecordModal } from './components/DeleteMedicalRecordModal';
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

// ── Screen ────────────────────────────────────────────────────────────────────

export const EditMedicalRecordScreen: React.FC = () => {
  const { t }  = useTranslation();
  const theme  = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const KIND_OPTIONS: KindOption[] = KIND_ORDER.map((kind) => ({
    kind,
    label: t(`care.recordKind_${kind}`),
    icon: KIND_ICONS[kind],
  }));

  const { records }                                               = useMedicalRecords();
  const { updateRecord, isPending: saving, error: serverError }  = useUpdateMedicalRecord();
  const { deleteRecord, isPending: deleting }                    = useDeleteMedicalRecord();

  const record = records.find((r) => r.id === id);

  useEffect(() => {
    if (!record) goBack(router);
  }, [record, router]);

  const [form, setForm] = useState<FormState>(() => ({
    kind:    record?.kind    ?? null,
    title:   record?.title   ?? '',
    date:    record?.date    ? new Date(record.date) : undefined,
    vetName: record?.vetName ?? '',
    summary: record?.summary ?? '',
  }));

  const [errors,     setErrors]     = useState<Partial<Record<'kind' | 'title' | 'date', string>>>({});
  const [showDelete, setShowDelete] = useState(false);

  if (!record) return null;

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.kind)         e.kind  = t('care.errorChooseRecordType');
    if (!form.title.trim()) e.title = t('care.errorTitleRequired');
    if (!form.date)         e.date  = t('care.errorSelectDate');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;
    updateRecord(
      {
        id:      record.id,
        kind:    form.kind!,
        title:   form.title.trim(),
        date:    form.date!.toISOString(),
        vetName: form.vetName.trim() || undefined,
        summary: form.summary.trim() || undefined,
      },
      { onSuccess: () => goBack(router) },
    );
  };

  const handleConfirmDelete = () => {
    deleteRecord(
      { id: record.id },
      {
        onSuccess: () => {
          setShowDelete(false);
          goBack(router);
        },
      },
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <ScreenContainer padded={false}>
      {/* Drag handle */}
      <View style={styles.handleWrap}>
        <View style={[styles.handle, { backgroundColor: theme.colors.border }]} />
      </View>

      {/* Header */}
      <Animated.View entering={FadeInDown.delay(0).duration(300).springify()}>
        <Header
          title={t('care.editRecord')}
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
                        borderColor:     active ? theme.colors.primary : theme.colors.border,
                        borderRadius:    theme.radii.lg,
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
                        color:      active ? theme.colors.textOnPrimary : theme.colors.textPrimary,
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

            {/* Footer */}
            <View style={[styles.footer, { borderTopColor: theme.colors.divider }]}>
              {serverError ? (
                <AppText variant="bodySm" style={{ color: theme.colors.danger, textAlign: 'center' }}>
                  {serverError.message}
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
                label={t('care.deleteRecord')}
                fullWidth
                onPress={() => setShowDelete(true)}
              />
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DeleteMedicalRecordModal
        visible={showDelete}
        recordTitle={record.title}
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
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  scroll: {
    paddingTop: 4,
    paddingBottom: 32,
  },
  fields: {
    gap: 0,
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
    paddingTop: 16,
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
});
