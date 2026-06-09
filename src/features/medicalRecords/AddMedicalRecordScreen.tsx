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

const KIND_OPTIONS: KindOption[] = [
  { kind: 'checkup',     label: 'Checkup',     icon: 'activity'    },
  { kind: 'vaccination', label: 'Vaccination', icon: 'shield'      },
  { kind: 'surgery',     label: 'Surgery',     icon: 'tool'        },
  { kind: 'dental',      label: 'Dental',      icon: 'smile'       },
  { kind: 'deworming',   label: 'Deworming',   icon: 'refresh-cw'  },
  { kind: 'allergy',     label: 'Allergy',     icon: 'alert-circle' },
  { kind: 'medication',  label: 'Medication',  icon: 'plus-circle' },
  { kind: 'other',       label: 'Other',       icon: 'file-text'   },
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
  const theme = useTheme();
  const router = useRouter();
  const { createRecord, isPending, error: serverError } = useCreateMedicalRecord();

  const [form, setForm] = React.useState<FormState>(DEFAULT_FORM);
  const [errors, setErrors] = React.useState<Partial<Record<'kind' | 'title' | 'date', string>>>({});
  const [saved, setSaved] = React.useState(false);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const e: typeof errors = {};
    if (!form.kind)        e.kind  = 'Please choose a record type.';
    if (!form.title.trim()) e.title = 'Title is required.';
    if (!form.date)        e.date  = 'Please select a date.';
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
            Record saved!
          </AppText>
          <AppText variant="bodySm" color="secondary" align="center" style={styles.savedSubtitle}>
            The record has been added to this pet's history.
          </AppText>
          <View style={styles.savedActions}>
            <PrimaryButton label="Add Another" fullWidth onPress={handleAddAnother} />
            <SecondaryButton label="Done" fullWidth onPress={() => goBack(router)} />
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
        <AppText variant="h3">Add Medical Record</AppText>
        <Pressable
          onPress={() => goBack(router)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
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
            Type *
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
            label="Title *"
            placeholder="e.g. Annual checkup"
            value={form.title}
            onChangeText={(v) => setField('title', v)}
            error={errors.title}
            autoCapitalize="sentences"
            returnKeyType="next"
            style={styles.field}
          />

          <DatePickerField
            label="Date *"
            value={form.date}
            onChange={(d) => setField('date', d)}
            maximumDate={new Date()}
            placeholder="Select date"
            style={styles.field}
          />
          {errors.date ? (
            <AppText variant="caption" style={{ color: theme.colors.danger, marginBottom: 8 }}>
              {errors.date}
            </AppText>
          ) : null}

          <TextInputField
            label="Vet / Clinic"
            placeholder="e.g. Dr. Kiri, Paws & Claws"
            value={form.vetName}
            onChangeText={(v) => setField('vetName', v)}
            autoCapitalize="words"
            returnKeyType="next"
            style={styles.field}
          />

          <TextAreaField
            label="Notes"
            placeholder="Any additional details…"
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
            label="Save Record"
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
