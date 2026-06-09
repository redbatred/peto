import React from 'react';
import { format } from 'date-fns';
import { AppointmentsIcon } from '@/components/icons';
import { PopupModal } from '@/components/modals/PopupModal';
import { useTheme } from '@/theme';

interface CancelAppointmentModalProps {
  visible: boolean;
  appointmentTypeLabel: string;
  startsAt: string;
  petName?: string;
  petPhotoUrl?: string;
  onKeep: () => void;
  onConfirmCancel: () => void;
  isSubmitting?: boolean;
}

function initialsFromName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export const CancelAppointmentModal: React.FC<CancelAppointmentModalProps> = ({
  visible,
  appointmentTypeLabel,
  startsAt,
  petName,
  petPhotoUrl,
  onKeep,
  onConfirmCancel,
  isSubmitting = false,
}) => {
  const theme = useTheme();

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<AppointmentsIcon size={38} color={theme.colors.accent} variant={theme.mode} />}
      title="Cancel Appointment?"
      description="Are you sure you want to cancel this appointment?"
      infoRow={{
        title: appointmentTypeLabel,
        subtitle: petName,
        imageUri: petPhotoUrl,
        fallbackInitials: initialsFromName(petName ?? 'Pet'),
        rightText: format(new Date(startsAt), 'MMM d, h:mm a'),
      }}
      secondaryAction={{
        label: 'Keep Appointment',
        onPress: onKeep,
        tone: 'secondary',
        disabled: isSubmitting,
      }}
      primaryAction={{
        label: 'Yes, Cancel',
        onPress: onConfirmCancel,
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
