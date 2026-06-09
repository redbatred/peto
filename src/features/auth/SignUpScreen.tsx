import React, { useState } from 'react';
import { goBack } from '@/lib/goBack';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useTheme } from '@/theme';

import { AuthScreenLayout } from './components/AuthScreenLayout';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { useSignUp } from './hooks/useSignUp';

interface FormState { fullName: string; email: string; password: string; confirmPassword: string }
interface FormErrors { fullName?: string; email?: string; password?: string; confirmPassword?: string }
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignUpScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();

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
    if (!form.fullName.trim()) next.fullName = 'Full name is required';
    if (!form.email.trim()) {
      next.email = 'Email is required';
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = 'Enter a valid email address';
    }
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match';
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
      heading="Create your account"
      subheading="Join thousands of pet owners already using Peto."
      imageHeight={200}
      overlap={70}
      heroTop={-27}
    >
      <TextInputField
        placeholder="Full name"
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
        placeholder="Email address"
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
        placeholder="Password"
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
        placeholder="Confirm password"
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
        <PrimaryButton label="Create Account" fullWidth loading={isPending} onPress={handleSubmit} />
        {serverError ? (
          <AppText variant="bodySm" style={[styles.serverError, { color: theme.colors.danger }]}>
            {serverError}
          </AppText>
        ) : null}

        <View style={styles.divider}>
          <View style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]} />
          <AppText variant="caption" color="secondary">or continue with</AppText>
          <View style={[styles.dividerLine, { backgroundColor: theme.colors.divider }]} />
        </View>

        <GoogleSignInButton />

        <View style={styles.footerRow}>
          <AppText variant="bodySm" color="secondary">Already have an account?</AppText>
          <Pressable onPress={goToSignIn} accessibilityRole="link">
            <AppText variant="bodySm" style={[styles.footerLink, { color: theme.colors.primary }]}>
              Sign In
            </AppText>
          </Pressable>
        </View>

        <AppText variant="caption" color="secondary" align="center" style={styles.terms}>
          By creating an account, you agree to our{' '}
          <AppText
            variant="caption"
            style={{ color: theme.colors.primary }}
            onPress={() => router.push('/legal?doc=terms' as never)}
          >
            Terms
          </AppText>
          {' '}and{' '}
          <AppText
            variant="caption"
            style={{ color: theme.colors.primary }}
            onPress={() => router.push('/legal?doc=privacy' as never)}
          >
            Privacy Policy
          </AppText>
          . We have zero tolerance for objectionable content or abusive behavior.
        </AppText>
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
