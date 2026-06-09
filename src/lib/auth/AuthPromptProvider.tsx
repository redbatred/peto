import React, { createContext, useCallback, useContext, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { useAuthStore } from '@/store/authStore';

interface PromptOptions {
  title?: string;
  message?: string;
}

interface AuthPromptValue {
  /** Run `action` if signed in; otherwise show the sign-in prompt. */
  requireAuth: (action: () => void, opts?: PromptOptions) => void;
  /** Force-show the sign-in prompt. */
  promptSignIn: (opts?: PromptOptions) => void;
}

const AuthPromptContext = createContext<AuthPromptValue | null>(null);

export function useRequireAuth(): AuthPromptValue {
  const ctx = useContext(AuthPromptContext);
  if (!ctx) throw new Error('useRequireAuth must be used within AuthPromptProvider');
  return ctx;
}

/**
 * Lets guests (Apple 5.1.1 "use the app without an account") browse freely, then
 * gates account-only actions behind a friendly prompt instead of letting them
 * hit a dead end or a 401. Wrap an action with `requireAuth(fn)`.
 */
export const AuthPromptProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useTheme();
  const [opts, setOpts] = useState<PromptOptions | null>(null);

  const promptSignIn = useCallback((o?: PromptOptions) => setOpts(o ?? {}), []);

  const requireAuth = useCallback((action: () => void, o?: PromptOptions) => {
    if (useAuthStore.getState().accessToken) action();
    else setOpts(o ?? {});
  }, []);

  const close = () => setOpts(null);
  const goSignIn = () => {
    close();
    router.push('/sign-in' as never);
  };

  return (
    <AuthPromptContext.Provider value={{ requireAuth, promptSignIn }}>
      {children}

      <Modal transparent visible={!!opts} animationType="fade" onRequestClose={close}>
        <Pressable style={[styles.backdrop, { backgroundColor: theme.colors.overlay }]} onPress={close}>
          <Pressable
            style={[
              styles.card,
              { backgroundColor: theme.colors.card, borderRadius: theme.radii.xl, ...theme.shadows.lg },
            ]}
            onPress={() => {}}
          >
            <View style={styles.iconWrap}>
              <Feather name="user-plus" size={28} color={theme.colors.primary} />
            </View>

            <AppText variant="h3" align="center" style={styles.title}>
              {opts?.title ?? 'Sign in to continue'}
            </AppText>
            <AppText variant="bodySm" color="secondary" align="center" style={styles.message}>
              {opts?.message ??
                'Create a free account to book visits, message clinics, and manage your pets.'}
            </AppText>

            <PrimaryButton label="Sign in or sign up" fullWidth onPress={goSignIn} style={{ marginTop: 4 }} />
            <Pressable onPress={close} hitSlop={8} style={styles.later}>
              <AppText variant="bodySm" color="secondary">
                Not now
              </AppText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </AuthPromptContext.Provider>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { marginBottom: 8 },
  message: { marginBottom: 22, lineHeight: 20 },
  later: { paddingVertical: 12, marginTop: 4 },
});
