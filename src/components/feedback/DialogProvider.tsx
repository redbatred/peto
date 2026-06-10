import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PopupModal } from '@/components/modals/PopupModal';
import { BottomSheet } from '@/components/feedback/BottomSheet';

// ── Public API ────────────────────────────────────────────────────────────────

type DialogTone = 'primary' | 'danger' | 'success';

interface AlertOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  tone?: DialogTone;
  icon?: keyof typeof Feather.glyphMap;
}

interface ConfirmOptions extends AlertOptions {
  cancelLabel?: string;
}

interface ChooseOption {
  label: string;
  value: string;
  danger?: boolean;
}

interface ChooseOptions {
  title: string;
  message?: string;
  options: ChooseOption[];
  cancelLabel?: string;
}

interface DialogValue {
  /** A pretty one-button notice. Resolves when dismissed. */
  alert: (opts: AlertOptions) => Promise<void>;
  /** A two-button confirm. Resolves true on confirm, false on cancel/dismiss. */
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  /** A bottom-sheet list of choices. Resolves the chosen value, or null if dismissed. */
  choose: (opts: ChooseOptions) => Promise<string | null>;
}

const DialogContext = createContext<DialogValue | null>(null);

export function useDialog(): DialogValue {
  const ctx = useContext(DialogContext);
  if (!ctx) throw new Error('useDialog must be used within DialogProvider');
  return ctx;
}

// ── Internal state shapes ─────────────────────────────────────────────────────

type ActiveDialog =
  | { kind: 'alert'; opts: AlertOptions; resolve: () => void }
  | { kind: 'confirm'; opts: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: 'choose'; opts: ChooseOptions; resolve: (v: string | null) => void };

const TONE_ICON: Record<DialogTone, keyof typeof Feather.glyphMap> = {
  primary: 'info',
  danger: 'alert-triangle',
  success: 'check-circle',
};

/**
 * App-wide replacement for the OS `Alert`. Gives every confirm / notice / picker
 * one consistent, on-brand look by rendering the shared PopupModal (and a cute
 * bottom sheet for multi-option pickers) behind a small imperative API.
 */
export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [active, setActive] = useState<ActiveDialog | null>(null);
  // Guard so a dialog only resolves once even if both onPress and onClose fire.
  const settled = useRef(false);

  const open = useCallback((d: ActiveDialog) => {
    settled.current = false;
    setActive(d);
  }, []);

  const close = useCallback(() => setActive(null), []);

  const alert = useCallback(
    (opts: AlertOptions) =>
      new Promise<void>((resolve) => open({ kind: 'alert', opts, resolve })),
    [open],
  );

  const confirm = useCallback(
    (opts: ConfirmOptions) =>
      new Promise<boolean>((resolve) => open({ kind: 'confirm', opts, resolve })),
    [open],
  );

  const choose = useCallback(
    (opts: ChooseOptions) =>
      new Promise<string | null>((resolve) => open({ kind: 'choose', opts, resolve })),
    [open],
  );

  const toneColor = (tone: DialogTone = 'primary') =>
    tone === 'danger'
      ? theme.colors.danger
      : tone === 'success'
        ? theme.colors.primary
        : theme.colors.primary;

  const renderPopup = () => {
    if (!active || active.kind === 'choose') return null;
    const { opts } = active;
    const tone = opts.tone ?? (active.kind === 'confirm' ? 'primary' : 'primary');
    const iconName = opts.icon ?? TONE_ICON[tone];

    const finish = (cb: () => void) => {
      if (settled.current) return;
      settled.current = true;
      cb();
      close();
    };

    if (active.kind === 'alert') {
      return (
        <PopupModal
          visible
          variant={tone === 'danger' ? 'secondary' : 'success'}
          icon={<Feather name={iconName} size={32} color={toneColor(tone)} />}
          title={opts.title}
          description={opts.message}
          primaryAction={{
            label: opts.confirmLabel ?? t('common.ok'),
            onPress: () => finish(() => active.resolve()),
          }}
          onClose={() => finish(() => active.resolve())}
        />
      );
    }

    // confirm
    return (
      <PopupModal
        visible
        variant={tone === 'danger' ? 'secondary' : 'main'}
        icon={<Feather name={iconName} size={32} color={toneColor(tone)} />}
        title={opts.title}
        description={opts.message}
        primaryAction={{
          label: opts.confirmLabel ?? t('common.confirm'),
          tone: tone === 'danger' ? 'danger' : 'primary',
          onPress: () => finish(() => active.resolve(true)),
        }}
        secondaryAction={{
          label: active.opts.cancelLabel ?? t('common.cancel'),
          tone: 'secondary',
          onPress: () => finish(() => active.resolve(false)),
        }}
        onClose={() => finish(() => active.resolve(false))}
      />
    );
  };

  const renderChoose = () => {
    if (!active || active.kind !== 'choose') return null;
    const { opts } = active;

    const finish = (value: string | null) => {
      if (settled.current) return;
      settled.current = true;
      active.resolve(value);
      close();
    };

    return (
      <BottomSheet onClose={() => finish(null)}>
        <AppText variant="h4" align="center" style={styles.sheetTitle}>
          {opts.title}
        </AppText>
        {opts.message ? (
          <AppText variant="bodySm" color="secondary" align="center" style={styles.sheetMessage}>
            {opts.message}
          </AppText>
        ) : null}

        {opts.options.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => finish(o.value)}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: o.danger
                  ? theme.colors.dangerSoft
                  : pressed
                    ? theme.colors.primarySoft
                    : theme.colors.surface,
                borderColor: o.danger ? theme.colors.danger : theme.colors.border,
                borderWidth: 1,
                borderRadius: theme.radii.lg,
                opacity: pressed ? 0.9 : 1,
              },
            ]}
          >
            <AppText
              variant="body"
              align="center"
              style={{
                color: o.danger ? theme.colors.danger : theme.colors.textPrimary,
                fontWeight: '600',
              }}
            >
              {o.label}
            </AppText>
          </Pressable>
        ))}

        <Pressable
          onPress={() => finish(null)}
          style={[styles.cancel, { borderColor: theme.colors.border }]}
        >
          <AppText variant="body" color="secondary">
            {opts.cancelLabel ?? t('common.cancel')}
          </AppText>
        </Pressable>
      </BottomSheet>
    );
  };

  return (
    <DialogContext.Provider value={{ alert, confirm, choose }}>
      {children}
      {renderPopup()}
      {renderChoose()}
    </DialogContext.Provider>
  );
};

const styles = StyleSheet.create({
  sheetTitle: { marginBottom: 4 },
  sheetMessage: { marginBottom: 12 },
  option: {
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  cancel: {
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
});
