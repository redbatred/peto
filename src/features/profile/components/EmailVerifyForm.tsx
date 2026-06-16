import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';

interface Props {
  email?: string;
  onRequest: () => Promise<{ devCode?: string }>;
  onConfirm: (code: string) => void;
  requesting: boolean;
  confirming: boolean;
  confirmError: string | null;
  confirmed: boolean;
}

/** Shared email-verification form (consumer + business reuse it): auto-sends a
 *  code on mount, lets the user enter it, and offers a resend. */
export const EmailVerifyForm: React.FC<Props> = ({ email, onRequest, onConfirm, requesting, confirming, confirmError, confirmed }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const send = () => {
    onRequest()
      .then((res) => { setSent(true); if (res.devCode) { setDevCode(res.devCode); setCode(res.devCode); } })
      .catch(() => { /* surfaced via the resend button */ });
  };

  useEffect(() => { send(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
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
        onSubmitEditing={() => code.length === 6 && onConfirm(code)}
      />

      {confirmError ? <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 12 }}>{confirmError}</AppText> : null}
      {confirmed ? <AppText variant="bodySm" style={{ color: theme.colors.success, marginTop: 12 }}>{t('settings.emailVerified')}</AppText> : null}

      <PrimaryButton
        label={t('settings.verifyEmail')}
        fullWidth
        loading={confirming}
        disabled={confirmed || code.length !== 6}
        onPress={() => onConfirm(code)}
        style={{ marginTop: 24 }}
      />

      <Pressable onPress={send} disabled={requesting} accessibilityRole="button" style={styles.resend}>
        <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600' }}>
          {requesting ? t('settings.sending') : sent ? t('settings.resendCode') : t('settings.sendCode')}
        </AppText>
      </Pressable>
    </>
  );
};

const styles = StyleSheet.create({
  devNote: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', marginBottom: 14 },
  resend: { alignSelf: 'center', marginTop: 18, padding: 8 },
});
