import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { TextInputField } from '@/components/inputs/TextInputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';

interface Props {
  /** Called with validated values; the parent owns the API call. */
  onSubmit: (currentPassword: string, newPassword: string) => void;
  isPending: boolean;
  serverError: string | null;
  done: boolean;
}

/** Shared current/new/confirm password form (consumer + business reuse it). */
export const PasswordChangeForm: React.FC<Props> = ({ onSubmit, isPending, serverError, done }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    setLocalError(null);
    if (!current) { setLocalError(t('settings.currentPasswordRequired')); return; }
    if (next.length < 8) { setLocalError(t('misc.passwordMinLength')); return; }
    if (next !== confirm) { setLocalError(t('settings.passwordsDoNotMatch')); return; }
    if (next === current) { setLocalError(t('settings.newPasswordSameAsOld')); return; }
    onSubmit(current, next);
  };

  const error = localError ?? serverError;

  return (
    <>
      <TextInputField
        label={t('settings.currentPassword')}
        leftIcon="lock"
        value={current}
        onChangeText={(v) => { setCurrent(v); setLocalError(null); }}
        secureTextEntry={!show}
        autoCapitalize="none"
        returnKeyType="next"
        style={{ marginBottom: 12 }}
      />
      <TextInputField
        label={t('misc.newPassword')}
        leftIcon="lock"
        rightIcon={show ? 'eye' : 'eye-off'}
        onRightIconPress={() => setShow((v) => !v)}
        value={next}
        onChangeText={(v) => { setNext(v); setLocalError(null); }}
        secureTextEntry={!show}
        autoComplete="new-password"
        autoCapitalize="none"
        returnKeyType="next"
        style={{ marginBottom: 12 }}
      />
      <TextInputField
        label={t('settings.confirmNewPassword')}
        leftIcon="lock"
        value={confirm}
        onChangeText={(v) => { setConfirm(v); setLocalError(null); }}
        secureTextEntry={!show}
        autoComplete="new-password"
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      {error ? <AppText variant="bodySm" style={{ color: theme.colors.danger, marginTop: 12 }}>{error}</AppText> : null}
      {done ? <AppText variant="bodySm" style={{ color: theme.colors.success, marginTop: 12 }}>{t('settings.passwordChanged')}</AppText> : null}

      <PrimaryButton
        label={t('settings.changePassword')}
        fullWidth
        loading={isPending}
        disabled={done}
        onPress={submit}
        style={{ marginTop: 24 }}
      />
    </>
  );
};
