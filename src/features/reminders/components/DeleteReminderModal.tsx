import React from 'react';
import { useTranslation } from 'react-i18next';
import { PopupModal } from '@/components/modals/PopupModal';
import { RemindersIcon } from '@/components/icons';
import { useTheme } from '@/theme';
import type { Reminder } from '@/types';

interface DeleteReminderModalProps {
  visible:       boolean;
  reminderTitle: string;
  reminderKind:  Reminder['kind'];
  onKeep:        () => void;
  onConfirm:     () => void;
  isSubmitting?: boolean;
}

export const DeleteReminderModal: React.FC<DeleteReminderModalProps> = ({
  visible,
  reminderTitle,
  reminderKind,
  onKeep,
  onConfirm,
  isSubmitting = false,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const kindDisplay: Record<Reminder['kind'], string> = {
    vaccine:     t('care.vaccineReminder'),
    medication:  t('care.medicationReminder'),
    grooming:    t('care.groomingReminder'),
    appointment: t('care.appointmentReminder'),
    custom:      t('care.customReminder'),
  };

  return (
    <PopupModal
      visible={visible}
      variant="secondary"
      icon={<RemindersIcon size={38} color={theme.colors.secondary} variant={theme.mode} />}
      title={t('care.deleteReminderTitle')}
      description={t('care.deleteReminderDesc')}
      infoRow={{
        title: reminderTitle,
        subtitle: kindDisplay[reminderKind],
        fallbackInitials: reminderTitle.slice(0, 2),
      }}
      secondaryAction={{
        label: t('care.keepReminder'),
        onPress: onKeep,
        tone: 'secondary',
        disabled: isSubmitting,
      }}
      primaryAction={{
        label: t('common.delete'),
        onPress: onConfirm,
        tone: 'danger',
        loading: isSubmitting,
        disabled: isSubmitting,
      }}
      onClose={onKeep}
      closeDisabled={isSubmitting}
      dismissOnBackdropPress={!isSubmitting}
    />
  );
};
