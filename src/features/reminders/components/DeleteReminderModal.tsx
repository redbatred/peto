import React from 'react';
import { PopupModal } from '@/components/modals/PopupModal';
import { RemindersIcon } from '@/components/icons';
import { useTheme } from '@/theme';
import type { Reminder } from '@/types';

const KIND_DISPLAY: Record<Reminder['kind'], string> = {
  vaccine:     'Vaccine reminder',
  medication:  'Medication reminder',
  grooming:    'Grooming reminder',
  appointment: 'Appointment reminder',
  custom:      'Custom reminder',
};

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

  return (
    <PopupModal
      visible={visible}
      variant="secondary"
      icon={<RemindersIcon size={38} color={theme.colors.secondary} variant={theme.mode} />}
      title="Delete Reminder?"
      description="Are you sure you want to delete this reminder?"
      infoRow={{
        title: reminderTitle,
        subtitle: KIND_DISPLAY[reminderKind],
        fallbackInitials: reminderTitle.slice(0, 2),
      }}
      secondaryAction={{
        label: 'Keep Reminder',
        onPress: onKeep,
        tone: 'secondary',
        disabled: isSubmitting,
      }}
      primaryAction={{
        label: 'Delete',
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
