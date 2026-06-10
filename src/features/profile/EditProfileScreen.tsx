import React, { useState } from 'react';
import { goBack } from '@/lib/goBack';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';

import { useTheme } from '@/theme';
import { useAuthStore } from '@/store/authStore';
import { useUpdateProfile } from './hooks/useUpdateProfile';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { ProfilePhotoField } from './components/ProfilePhotoField';

// ── Validation ────────────────────────────────────────────────────────────────

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
}

function validate(fullName: string, email: string, phone: string, t: TFunction): FormErrors {
  const errors: FormErrors = {};
  if (!fullName.trim()) errors.fullName = t('misc.fullNameRequired');
  if (!EMAIL_REGEX.test(email.trim())) errors.email = t('misc.invalidEmail');
  if (phone && phone.length > 30) errors.phone = t('misc.phoneTooLong');
  return errors;
}

// ── Screen ────────────────────────────────────────────────────────────────────

export const EditProfileScreen: React.FC = () => {
  const theme  = useTheme();
  const router = useRouter();
  const { t }  = useTranslation();
  const user   = useAuthStore((s) => s.user);

  const [fullName,  setFullName]  = useState(user?.fullName ?? '');
  const [email,     setEmail]     = useState(user?.email ?? '');
  const [phone,     setPhone]     = useState(user?.phone ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [errors,    setErrors]    = useState<FormErrors>({});

  const { updateProfile, isPending, error: serverError } = useUpdateProfile();

  const isDirty =
    fullName.trim() !== (user?.fullName ?? '') ||
    email.trim()    !== (user?.email    ?? '') ||
    phone.trim()    !== (user?.phone    ?? '') ||
    (avatarUrl ?? '') !== (user?.avatarUrl ?? '');

  const handleSave = () => {
    const errs = validate(fullName, email, phone, t);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    updateProfile(
      {
        fullName:  fullName.trim(),
        email:     email.trim(),
        phone:     phone.trim() || null,
        avatarUrl: avatarUrl || null,
      },
      { onSuccess: () => goBack(router) },
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
      >
        {/* ── Header ── */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: theme.colors.divider,
              paddingHorizontal: theme.spacing.lg,
              paddingVertical:   theme.spacing.md,
            },
          ]}
        >
          <Pressable
            onPress={() => goBack(router)}
            accessibilityRole="button"
            style={[styles.closeBtn, { borderColor: theme.colors.border }]}
          >
            <XIcon size={18} color={theme.colors.textSecondary} />
          </Pressable>

          <AppText variant="h3">{t('misc.editProfile')}</AppText>

          <View style={styles.headerSpacer} />
        </View>

        {/* ── Form ── */}
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: theme.spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: 'center', marginBottom: 8 }}>
            <ProfilePhotoField
              uri={avatarUrl}
              fullName={fullName}
              onChange={setAvatarUrl}
            />
          </View>

          <TextInputField
            label={t('auth.fullName')}
            value={fullName}
            onChangeText={(t) => { setFullName(t); setErrors((e) => ({ ...e, fullName: undefined })); }}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            error={errors.fullName}
          />

          <TextInputField
            label={t('auth.email')}
            value={email}
            onChangeText={(t) => { setEmail(t); setErrors((e) => ({ ...e, email: undefined })); }}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            error={errors.email}
          />

          <TextInputField
            label={t('misc.phoneOptional')}
            value={phone}
            onChangeText={(t) => { setPhone(t); setErrors((e) => ({ ...e, phone: undefined })); }}
            keyboardType="phone-pad"
            returnKeyType="done"
            error={errors.phone}
          />

          {serverError ? (
            <AppText
              variant="bodySm"
              style={{ color: theme.colors.danger, marginTop: 4 }}
            >
              {serverError}
            </AppText>
          ) : null}

          <PrimaryButton
            label={t('misc.saveChanges')}
            fullWidth
            loading={isPending}
            disabled={!isDirty || isPending}
            onPress={handleSave}
            style={{ marginTop: theme.spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  scroll: {
    paddingTop: 24,
    paddingBottom: 48,
    gap: 16,
  },
});
