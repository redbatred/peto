import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { FontAwesome5, Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowRightIcon } from 'phosphor-react-native';

import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useTheme } from '@/theme';
import { useAuthStore } from '@/store/authStore';

import { AuthScreenLayout } from './components/AuthScreenLayout';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ClinicPortalLink } from './components/ClinicPortalLink';
import { useSignIn } from './hooks/useSignIn';

interface FormState { email: string; password: string }
interface FormErrors { email?: string; password?: string }
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignInScreen: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { signIn, isPending, error: serverError } = useSignIn();

  const [form, setFormState] = useState<FormState>({ email: '', password: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [accountTypeVisible, setAccountTypeVisible] = useState(false);

  const setField = (key: keyof FormState, value: string) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!form.email.trim()) {
      next.email = t('misc.emailRequired');
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = t('misc.invalidEmail');
    }
    if (!form.password) next.password = t('misc.passwordRequired');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    signIn({ email: form.email.trim(), password: form.password });
  };

  const handleGuest = () => {
    useAuthStore.getState().continueAsGuest();
    router.replace('/(tabs)' as never);
  };

  // ── Account-type selector modal ───────────────────────────────────────────
  const accountTypeModal = (
    <Modal
      visible={accountTypeVisible}
      animationType="none"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setAccountTypeVisible(false)}
    >
      <Pressable style={[styles.modalOverlay, { backgroundColor: theme.colors.overlay }]} onPress={() => setAccountTypeVisible(false)}>
        <Animated.View entering={SlideInDown.duration(260)} style={styles.modalSheetWrap}>
        <Pressable style={[styles.modalSheet, { backgroundColor: theme.colors.background, paddingBottom: insets.bottom + 16 }]}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.colors.border }]} />
          <AppText variant="h3" style={styles.sheetTitle}>{t('auth.createAccount')}</AppText>
          <AppText variant="bodySm" color="secondary" style={styles.sheetSub}>
            {t('misc.signUpAsPrompt')}
          </AppText>

          <View style={styles.selectorRow}>
            <Pressable
              style={[styles.selectorCard, { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary }]}
              onPress={() => { setAccountTypeVisible(false); router.push('/sign-up' as any); }}
              accessibilityRole="button"
            >
              <View style={styles.selectorIconBox}>
                <FontAwesome5 name="paw" size={26} color={theme.colors.primary} solid />
              </View>
              <AppText variant="h4" style={styles.selectorTitle}>{t('auth.petOwner')}</AppText>
              <AppText variant="caption" color="secondary" style={styles.selectorCaption}>
                {t('auth.petOwnerDesc')}
              </AppText>
            </Pressable>

            <Pressable
              style={[styles.selectorCard, { backgroundColor: theme.colors.infoSoft, borderColor: theme.colors.info }]}
              onPress={() => { setAccountTypeVisible(false); router.push('/business-sign-up' as any); }}
              accessibilityRole="button"
            >
              <View style={styles.selectorIconBox}>
                <Feather name="briefcase" size={26} color={theme.colors.info} />
              </View>
              <AppText variant="h4" style={styles.selectorTitle}>{t('auth.business')}</AppText>
              <AppText variant="caption" color="secondary" style={styles.selectorCaption}>
                {t('auth.businessDesc')}
              </AppText>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setAccountTypeVisible(false)}
            style={[styles.sheetCancel, { borderColor: theme.colors.border }]}
          >
            <AppText variant="body" color="secondary">{t('common.cancel')}</AppText>
          </Pressable>
        </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );

  return (
    <AuthScreenLayout
      heading={t('misc.welcomeBack')}
      subheading={t('misc.welcomeBackSub')}
      imageHeight={220}
      overlap={85}
      heroTop={-38}
      overlay={accountTypeModal}
    >
      <TextInputField
        placeholder={t('misc.emailAddress')}
        leftIcon="mail"
        value={form.email}
        onChangeText={(v) => setField('email', v)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        returnKeyType="next"
        error={errors.email}
        style={styles.fieldGap}
      />
      <TextInputField
        placeholder={t('auth.password')}
        leftIcon="lock"
        rightIcon={showPassword ? 'eye' : 'eye-off'}
        onRightIconPress={() => setShowPassword((v) => !v)}
        value={form.password}
        onChangeText={(v) => setField('password', v)}
        secureTextEntry={!showPassword}
        autoComplete="password"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        error={errors.password}
      />

      <Pressable
        onPress={() => router.push('/forgot-password' as never)}
        style={styles.forgotLink}
        accessibilityRole="button"
        accessibilityLabel={t('auth.forgotPassword')}
      >
        <AppText variant="bodySm" style={{ color: theme.colors.primary }}>{t('auth.forgotPassword')}</AppText>
      </Pressable>

      <PrimaryButton
        label={t('auth.signIn')}
        fullWidth
        loading={isPending}
        rightIcon={<ArrowRightIcon size={18} color={theme.colors.textOnPrimary} weight="bold" />}
        onPress={handleSubmit}
      />
      {serverError ? (
        <AppText variant="bodySm" style={[styles.serverError, { color: theme.colors.danger }]}>
          {serverError}
        </AppText>
      ) : null}

      <View style={styles.divider}>
        <View style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]} />
        <AppText variant="caption" color="secondary">{t('misc.orContinueWith')}</AppText>
        <View style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]} />
      </View>

      <GoogleSignInButton />

      <View style={styles.footerRow}>
        <AppText variant="bodySm" color="secondary">{t('misc.newToPeto')}</AppText>
        <Pressable onPress={() => setAccountTypeVisible(true)} accessibilityRole="link">
          <AppText variant="bodySm" style={[styles.footerLink, { color: theme.colors.primary }]}>
            {t('misc.createAnAccount')}
          </AppText>
        </Pressable>
      </View>

      <Pressable
        onPress={handleGuest}
        style={[styles.guestButton, { borderColor: theme.colors.border }]}
        accessibilityRole="button"
        accessibilityLabel={t('auth.continueAsGuest')}
        hitSlop={6}
      >
        <Feather name="compass" size={16} color={theme.colors.textSecondary} />
        <AppText variant="bodySm" color="secondary" style={styles.guestLabel}>
          {t('auth.continueAsGuest')}
        </AppText>
      </Pressable>

      <ClinicPortalLink />
    </AuthScreenLayout>
  );
};

const styles = StyleSheet.create({
  fieldGap: { marginBottom: 12 },
  forgotLink: { alignSelf: 'flex-end', marginTop: 10, marginBottom: 24 },
  serverError: { textAlign: 'center', marginTop: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 24, gap: 12 },
  dividerLine: { flex: 1, height: 1 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 4,
  },
  footerLink: { fontWeight: '600' },
  guestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    paddingVertical: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
  guestLabel: { fontWeight: '600' },
  // Account type modal
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalSheetWrap: { width: '100%' },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2,
    alignSelf: 'center', marginBottom: 20,
  },
  sheetTitle: { textAlign: 'center', marginBottom: 6 },
  sheetSub:   { textAlign: 'center', marginBottom: 24 },
  selectorRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  selectorCard: {
    flex: 1, borderRadius: 20, borderWidth: 1.5,
    paddingVertical: 24, paddingHorizontal: 16,
    alignItems: 'center',
  },
  selectorIconBox: {
    width: 60, height: 60, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  selectorTitle: { marginTop: 14, textAlign: 'center' },
  selectorCaption: { textAlign: 'center', marginTop: 6 },
  sheetCancel: {
    borderWidth: 1, borderRadius: 14,
    paddingVertical: 14, alignItems: 'center', marginTop: 4,
  },
});
