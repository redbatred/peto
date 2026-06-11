import React, { useState } from 'react';
import { goBack } from '@/lib/goBack';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useTheme } from '@/theme';

import { AuthScreenLayout } from './components/AuthScreenLayout';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ClinicPortalLink } from './components/ClinicPortalLink';
import { useSignUp } from './hooks/useSignUp';

interface FormState { fullName: string; email: string; password: string; confirmPassword: string }
interface FormErrors { fullName?: string; email?: string; password?: string; confirmPassword?: string }
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignUpScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const { signUp, isPending, error: serverError } = useSignUp();

  const [form, setFormState] = useState<FormState>({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const setField = (key: keyof FormState, value: string) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!form.fullName.trim()) next.fullName = t('misc.fullNameRequiredShort');
    if (!form.email.trim()) {
      next.email = t('misc.emailRequired');
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = t('misc.invalidEmail');
    }
    if (form.password.length < 8) next.password = t('misc.passwordMinLength');
    if (form.confirmPassword !== form.password) next.confirmPassword = t('misc.passwordsNoMatch');
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    signUp({ fullName: form.fullName.trim(), email: form.email.trim(), password: form.password });
  };

  // Always navigate explicitly to sign-in. Onboarding reaches sign-up via
  // `replace` (empty back stack), so `goBack(router)` would throw
  // "GO_BACK was not handled by any navigator"; `replace` is deterministic and
  // always lands on the sign-in screen regardless of how the user got here.
  const goToSignIn = () => router.replace('/sign-in');

  return (
    <AuthScreenLayout
      heading={t('auth.createAccount')}
      subheading={t('misc.signUpSub')}
      imageHeight={200}
      overlap={70}
      heroTop={-27}
    >
      <TextInputField
        placeholder={t('auth.fullName')}
        leftIcon="user"
        value={form.fullName}
        onChangeText={(v) => setField('fullName', v)}
        autoCapitalize="words"
        autoComplete="name"
        returnKeyType="next"
        error={errors.fullName}
        style={styles.fieldGap}
      />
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
        autoComplete="new-password"
        returnKeyType="next"
        error={errors.password}
        style={styles.fieldGap}
      />
      <TextInputField
        placeholder={t('misc.confirmPassword')}
        leftIcon="lock"
        rightIcon={showConfirm ? 'eye' : 'eye-off'}
        onRightIconPress={() => setShowConfirm((v) => !v)}
        value={form.confirmPassword}
        onChangeText={(v) => setField('confirmPassword', v)}
        secureTextEntry={!showConfirm}
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={handleSubmit}
        error={errors.confirmPassword}
      />

      <View style={styles.actionsArea}>
        <PrimaryButton label={t('misc.createAccountBtn')} fullWidth loading={isPending} onPress={handleSubmit} />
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
          <AppText variant="bodySm" color="secondary">{t('auth.haveAccount')}</AppText>
          <Pressable onPress={goToSignIn} accessibilityRole="link">
            <AppText variant="bodySm" style={[styles.footerLink, { color: theme.colors.primary }]}>
              {t('auth.signIn')}
            </AppText>
          </Pressable>
        </View>

        <AppText variant="caption" color="secondary" align="center" style={styles.terms}>
          {t('misc.termsAgreePrefix')}{' '}
          <AppText
            variant="caption"
            style={{ color: theme.colors.primary }}
            onPress={() => router.push('/legal?doc=terms' as never)}
          >
            {t('misc.termsShort')}
          </AppText>
          {' '}{t('misc.and')}{' '}
          <AppText
            variant="caption"
            style={{ color: theme.colors.primary }}
            onPress={() => router.push('/legal?doc=privacy' as never)}
          >
            {t('settings.privacy')}
          </AppText>
          {t('misc.termsAgreeSuffix')}
        </AppText>

        <ClinicPortalLink />
      </View>
    </AuthScreenLayout>
  );
};

const styles = StyleSheet.create({
  fieldGap: { marginBottom: 12 },
  actionsArea: { marginTop: 24 },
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
  terms: { marginTop: 16, paddingHorizontal: 8, lineHeight: 17 },
});
