import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { X } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { DangerButton } from '@/components/buttons/DangerButton';
import { useTheme } from '@/theme';
import { PopupInfoRow, type PopupInfoRowProps } from './PopupInfoRow';

export type PopupModalVariant = 'main' | 'secondary' | 'success';
export type PopupActionTone = 'primary' | 'secondary' | 'danger';

export interface PopupAction {
  label: string;
  onPress: () => void;
  tone?: PopupActionTone;
  loading?: boolean;
  disabled?: boolean;
}

export interface PopupModalProps {
  visible: boolean;
  variant?: PopupModalVariant;
  icon: React.ReactNode;
  title: string;
  description?: string;
  infoRow?: PopupInfoRowProps;
  primaryAction: PopupAction;
  secondaryAction?: PopupAction;
  onClose: () => void;
  closeDisabled?: boolean;
  dismissOnBackdropPress?: boolean;
}

const VARIANT_ACCENT: Record<PopupModalVariant, 'accent' | 'secondary' | 'primary'> = {
  main: 'accent',
  secondary: 'secondary',
  success: 'primary',
};

export const PopupModal: React.FC<PopupModalProps> = ({
  visible,
  variant = 'main',
  icon,
  title,
  description,
  infoRow,
  primaryAction,
  secondaryAction,
  onClose,
  closeDisabled = false,
  dismissOnBackdropPress = true,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const accentColor =
    VARIANT_ACCENT[variant] === 'accent'
      ? theme.colors.accent
      : VARIANT_ACCENT[variant] === 'secondary'
        ? theme.colors.secondary
        : theme.colors.primary;
  const secondaryStroke = theme.colors.primary;

  const renderAction = (action: PopupAction, isSecondary = false) => {
    const tone = action.tone ?? (isSecondary ? 'secondary' : 'primary');

    if (tone === 'danger') {
      return (
        <DangerButton
          label={action.label}
          onPress={action.onPress}
          loading={action.loading}
          disabled={action.disabled}
          fullWidth
        />
      );
    }

    if (tone === 'secondary') {
      return (
        <SecondaryButton
          label={action.label}
          onPress={action.onPress}
          loading={action.loading}
          disabled={action.disabled}
          fullWidth
          style={[
            styles.secondary,
            {
              borderColor: secondaryStroke,
              borderWidth: theme.borderWidths.thin,
              backgroundColor: 'transparent',
            },
          ] as any}
        />
      );
    }

    return (
      <PrimaryButton
        label={action.label}
        onPress={action.onPress}
        loading={action.loading}
        disabled={action.disabled}
        fullWidth
      />
    );
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={dismissOnBackdropPress && !closeDisabled ? onClose : undefined}
      >
        <TouchableWithoutFeedback>
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.colors.cardElevated,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              disabled={closeDisabled}
              style={[
                styles.close,
                {
                  opacity: closeDisabled ? 0.5 : 1,
                },
              ]}
            >
              <X size={16} color={theme.colors.textSecondary} weight="bold" />
            </Pressable>

            <View style={styles.hero}>{icon}</View>

            <AppText variant="h2" align="center" style={styles.title}>
              {title}
            </AppText>

            {description ? (
              <AppText variant="body" color="secondary" align="center" style={styles.description}>
                {description}
              </AppText>
            ) : null}

            {infoRow ? (
              <View style={styles.infoRowWrap}>
                <PopupInfoRow {...infoRow} />
              </View>
            ) : null}

            <View style={styles.actions}>
              {secondaryAction ? renderAction(secondaryAction, true) : null}
              {renderAction(primaryAction)}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 27, 42, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 370,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    shadowColor: 'rgba(13, 27, 42, 1)',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  close: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  hero: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 14,
  },
  description: {
    marginTop: 6,
    paddingHorizontal: 6,
  },
  infoRowWrap: {
    marginTop: 14,
  },
  actions: {
    marginTop: 14,
    gap: 10,
  },
  secondary: {
    borderRadius: 12,
  },
});
