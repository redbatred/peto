import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';
import { isGoogleConfigured } from '@/lib/config';
import { useGoogleSignIn } from '../hooks/useGoogleSignIn';
import { GoogleButton } from './GoogleButton';

const ErrorNote: React.FC<{ message: string }> = ({ message }) => {
  const theme = useTheme();
  return (
    <AppText variant="bodySm" style={[styles.note, { color: theme.colors.danger }]}>
      {message}
    </AppText>
  );
};

/**
 * Mounted only when Google is configured - `useIdTokenAuthRequest` throws if a
 * client ID is missing for the current platform, so the throwing hook must not
 * run otherwise.
 */
const ConfiguredButton: React.FC = () => {
  const { signInWithGoogle, isPending, error } = useGoogleSignIn();
  return (
    <>
      <GoogleButton onPress={signInWithGoogle} loading={isPending} />
      {error ? <ErrorNote message={error} /> : null}
    </>
  );
};

const UnconfiguredButton: React.FC = () => {
  const { t } = useTranslation();
  const [note, setNote] = useState<string | null>(null);
  return (
    <>
      <GoogleButton
        onPress={() => setNote(t('misc.googleNotConfigured'))}
      />
      {note ? <ErrorNote message={note} /> : null}
    </>
  );
};

/**
 * Drop-in "Continue with Google" control. `isGoogleConfigured` is a build-time
 * constant, so the branch is stable across renders (no hook-order issues).
 */
export const GoogleSignInButton: React.FC = () =>
  isGoogleConfigured ? <ConfiguredButton /> : <UnconfiguredButton />;

const styles = StyleSheet.create({
  note: { textAlign: 'center', marginTop: 10 },
});
