import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useTheme } from '@/theme';

import { AuthScreenLayout } from './components/AuthScreenLayout';
import { useRequestPasswordReset, useResetPassword } from './hooks/usePasswordReset';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { requestReset, isPending: requesting, error: requestError } = useRequestPasswordReset();
  const { resetPassword, isPending: resetting, error: resetError } = useResetPassword();

  const goToSignIn = () => router.replace('/sign-in');

  const handleRequest = () => {
    setLocalError(null);
    if (!EMAIL_REGEX.test(email.trim())) {
      setLocalError(t('misc.invalidEmail'));
      return;
    }
    requestReset(email.trim().toLowerCase(), {
      onSuccess: (res) => {
        setDevCode(res.devCode ?? null);
        if (res.devCode) setCode(res.devCode);
        setStep('reset');
      },
    });
  };

  const handleReset = () => {
    setLocalError(null);
    if (code.trim().length !== 6) {
      setLocalError(t('misc.enter6DigitCode'));
      return;
    }
    if (password.length < 8) {
      setLocalError(t('misc.passwordMinLength'));
      return;
    }
    resetPassword(
      { email: email.trim().toLowerCase(), code: code.trim(), password },
      {
        onSuccess: () => {
          setDone(true);
          setTimeout(goToSignIn, 1200);
        },
      },
    );
  };

  const error = localError ?? requestError ?? resetError;

  if (step === 'request') {
    return (
      <AuthScreenLayout
        heading={t('misc.forgotPasswordHeading')}
        subheading={t('misc.forgotPasswordSub')}
      >
        <TextInputField
          placeholder={t('misc.emailAddress')}
          leftIcon="mail"
          value={email}
          onChangeText={(v) => { setEmail(v); setLocalError(null); }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={handleRequest}
        />

        {error ? <ErrorText theme={theme}>{error}</ErrorText> : null}

        <PrimaryButton
          label={t('misc.sendResetCode')}
          fullWidth
          loading={requesting}
          onPress={handleRequest}
          style={{ marginTop: 20 }}
        />

        <FooterLink theme={theme} onPress={goToSignIn} prompt={t('misc.rememberIt')} action={t('misc.backToSignIn')} />
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout
      heading={t('misc.checkYourEmail')}
      subheading={t('misc.checkYourEmailSub', { email })}
    >
      {devCode ? (
        <View style={[styles.devNote, { backgroundColor: theme.colors.primarySoft }]}>
          <AppText variant="caption" style={{ color: theme.colors.primary }}>
            {t('misc.devModeCode', { code: devCode })}
          </AppText>
        </View>
      ) : null}

      <TextInputField
        placeholder={t('misc.sixDigitCode')}
        leftIcon="hash"
        value={code}
        onChangeText={(v) => { setCode(v.replace(/[^0-9]/g, '').slice(0, 6)); setLocalError(null); }}
        keyboardType="number-pad"
        returnKeyType="next"
        style={{ marginBottom: 12 }}
      />
      <TextInputField
        placeholder={t('misc.newPassword')}
        leftIcon="lock"
        rightIcon={showPassword ? 'eye' : 'eye-off'}
        onRightIconPress={() => setShowPassword((v) => !v)}
        value={password}
        onChangeText={(v) => { setPassword(v); setLocalError(null); }}
        secureTextEntry={!showPassword}
        autoComplete="new-password"
        returnKeyType="done"
        onSubmitEditing={handleReset}
      />

      {error ? <ErrorText theme={theme}>{error}</ErrorText> : null}
      {done ? (
        <AppText variant="bodySm" style={{ color: theme.colors.success, textAlign: 'center', marginTop: 10 }}>
          {t('misc.passwordUpdated')}
        </AppText>
      ) : null}

      <PrimaryButton
        label={t('misc.resetPassword')}
        fullWidth
        loading={resetting}
        disabled={done}
        onPress={handleReset}
        style={{ marginTop: 20 }}
      />

      <FooterLink theme={theme} onPress={() => setStep('request')} prompt={t('misc.wrongEmail')} action={t('misc.startOver')} />
    </AuthScreenLayout>
  );
};

const ErrorText: React.FC<{ theme: ReturnType<typeof useTheme>; children: React.ReactNode }> = ({ theme, children }) => (
  <AppText variant="bodySm" style={{ color: theme.colors.danger, textAlign: 'center', marginTop: 10 }}>
    {children}
  </AppText>
);

const FooterLink: React.FC<{ theme: ReturnType<typeof useTheme>; onPress: () => void; prompt: string; action: string }> = ({ theme, onPress, prompt, action }) => (
  <View style={styles.footerRow}>
    <AppText variant="bodySm" color="secondary">{prompt}</AppText>
    <Pressable onPress={onPress} accessibilityRole="link">
      <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600' }}>{action}</AppText>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    marginTop: 24,
  },
  devNote: {
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
});
