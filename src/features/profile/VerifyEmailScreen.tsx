import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';

import { goBack } from '@/lib/goBack';
import { useTheme } from '@/theme';
import { useAuthStore } from '@/store/authStore';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useEmailVerification } from './hooks/useEmailVerification';

export const VerifyEmailScreen: React.FC = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const email = useAuthStore((s) => s.user?.email);

  const { requestCode, requesting, confirmCode, confirming, confirmError, confirmed } = useEmailVerification();
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Auto-send a code on open.
  useEffect(() => {
    requestCode()
      .then((res) => { setSent(true); if (res.devCode) { setDevCode(res.devCode); setCode(res.devCode); } })
      .catch(() => { /* surfaced via the resend button */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (confirmed) { const id = setTimeout(() => goBack(router), 1000); return () => clearTimeout(id); }
  }, [confirmed, router]);

  const resend = () => {
    requestCode().then((res) => { setSent(true); if (res.devCode) { setDevCode(res.devCode); setCode(res.devCode); } }).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={[styles.header, { borderBottomColor: theme.colors.divider, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md }]}>
          <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.close')} style={[styles.closeBtn, { borderColor: theme.colors.border }]}>
            <XIcon size={18} color={theme.colors.textSecondary} />
          </Pressable>
          <AppText variant="h3">{t('settings.verifyEmail')}</AppText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }} keyboardShouldPersistTaps="handled">
          <AppText variant="body" color="secondary" style={{ marginBottom: 16 }}>
            {t('settings.verifyEmailSentTo', { email: email ?? '' })}
          </AppText>

          {devCode ? (
            <View style={[styles.devNote, { backgroundColor: theme.colors.primarySoft }]}>
              <AppText variant="caption" style={{ color: theme.colors.primary }}>{t('misc.devModeCode', { code: devCode })}</AppText>
            </View>
          ) : null}

          <TextInputField
            label={t('misc.sixDigitCode')}
            leftIcon="hash"
            value={code}
            onChangeText={(v) => setCode(v.replace(/[^0-9]/g, '').slice(0, 6))}
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={() => code.length === 6 && confirmCode(code)}
          />

          {confirmError ? (
            <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 12 }}>{confirmError}</AppText>
          ) : null}
          {confirmed ? (
            <AppText variant="bodySm" style={{ color: theme.colors.success, marginTop: 12 }}>{t('settings.emailVerified')}</AppText>
          ) : null}

          <PrimaryButton
            label={t('settings.verifyEmail')}
            fullWidth
            loading={confirming}
            disabled={confirmed || code.length !== 6}
            onPress={() => confirmCode(code)}
            style={{ marginTop: 24 }}
          />

          <Pressable onPress={resend} disabled={requesting} accessibilityRole="button" style={styles.resend}>
            <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600' }}>
              {requesting ? t('settings.sending') : sent ? t('settings.resendCode') : t('settings.sendCode')}
            </AppText>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  closeBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerSpacer: { width: 36 },
  devNote: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', marginBottom: 14 },
  resend: { alignSelf: 'center', marginTop: 18, padding: 8 },
});
