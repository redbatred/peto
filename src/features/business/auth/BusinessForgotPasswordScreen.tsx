import React, { useState } from 'react';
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { Card } from '@/components/cards/Card';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import {
  useRequestBusinessPasswordReset,
  useResetBusinessPassword,
} from '@/features/business/hooks/useBusinessPasswordReset';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const BusinessForgotPasswordScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const { requestReset, isPending: requesting, error: requestError } = useRequestBusinessPasswordReset();
  const { resetPassword, isPending: resetting, error: resetError } = useResetBusinessPassword();

  const goToSignIn = () => router.replace('/sign-in' as never);

  const handleRequest = () => {
    setLocalError(null);
    if (!EMAIL_REGEX.test(email.trim())) {
      setLocalError(t('business.errEnterValidEmail'));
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
      setLocalError(t('business.errEnter6DigitCode'));
      return;
    }
    if (password.length < 8) {
      setLocalError(t('business.errPasswordMin8'));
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
  const isRequest = step === 'request';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: theme.spacing.lg }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            onPress={() => (isRequest ? goBack(router) : setStep('request'))}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Feather name="arrow-left" size={20} color={theme.colors.textPrimary} />
          </Pressable>

          {/* ── Hero ─────────────────────────────────────────────── */}
          <View style={styles.hero}>
            <View style={[styles.logoBox, { backgroundColor: theme.colors.primarySoft }]}>
              <Feather name={isRequest ? 'lock' : 'mail'} size={32} color={theme.colors.primary} />
            </View>
            <AppText variant="h1" style={styles.heroTitle}>
              {isRequest ? t('business.forgotTitle') : t('business.checkEmailTitle')}
            </AppText>
            <AppText variant="body" color="secondary" style={styles.heroSub}>
              {isRequest
                ? t('business.forgotSubtitle')
                : t('business.checkEmailSubtitle', { email })}
            </AppText>
          </View>

          {/* ── Form card ────────────────────────────────────────── */}
          <Card style={{ marginBottom: theme.spacing.lg }}>
            {isRequest ? (
              <TextInputField
                label={t('auth.email')}
                placeholder="business@email.com"
                value={email}
                onChangeText={(v) => { setEmail(v); setLocalError(null); }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                returnKeyType="send"
                onSubmitEditing={handleRequest}
                style={styles.field}
              />
            ) : (
              <>
                {devCode ? (
                  <View style={[styles.devNote, { backgroundColor: theme.colors.primarySoft }]}>
                    <AppText variant="caption" style={{ color: theme.colors.primary }}>
                      {t('business.devModeCode', { code: devCode })}
                    </AppText>
                  </View>
                ) : null}

                <TextInputField
                  label={t('business.resetCodeLabel')}
                  placeholder={t('business.resetCodePlaceholder')}
                  value={code}
                  onChangeText={(v) => { setCode(v.replace(/[^0-9]/g, '').slice(0, 6)); setLocalError(null); }}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  style={styles.field}
                />
                <TextInputField
                  label={t('business.newPasswordLabel')}
                  placeholder={t('business.atLeast8Chars')}
                  value={password}
                  onChangeText={(v) => { setPassword(v); setLocalError(null); }}
                  secureTextEntry={!showPw}
                  rightIcon={showPw ? 'eye' : 'eye-off'}
                  onRightIconPress={() => setShowPw((x) => !x)}
                  autoComplete="new-password"
                  returnKeyType="done"
                  onSubmitEditing={handleReset}
                  style={styles.field}
                />
              </>
            )}

            {error ? (
              <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 4 }}>
                {error}
              </AppText>
            ) : null}
            {done ? (
              <AppText variant="bodySm" style={{ color: theme.colors.success, marginTop: 4 }}>
                {t('business.passwordUpdatedRedirecting')}
              </AppText>
            ) : null}
          </Card>

          <PrimaryButton
            label={isRequest ? t('business.sendResetCode') : t('business.resetPasswordBtn')}
            fullWidth
            loading={isRequest ? requesting : resetting}
            disabled={done}
            onPress={isRequest ? handleRequest : handleReset}
          />

          <View style={styles.footer}>
            <AppText variant="bodySm" color="secondary">{t('business.rememberIt')}</AppText>
            <Pressable onPress={goToSignIn}>
              <AppText variant="bodySm" style={{ color: theme.colors.primary, marginLeft: 4 }}>
                {t('business.backToSignIn')}
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root:      { flex: 1 },
  flex:      { flex: 1 },
  scroll:    { flexGrow: 1, paddingTop: 16, paddingBottom: 40 },
  backBtn:   { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  field:     { marginBottom: 12 },
  footer:    { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
  hero:      { alignItems: 'center', marginTop: 8, marginBottom: 32 },
  logoBox:   { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  heroTitle: { textAlign: 'center', marginBottom: 6 },
  heroSub:   { textAlign: 'center' },
  devNote:   { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', marginBottom: 14 },
});
