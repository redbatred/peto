import React from 'react';
import { PopupModal } from '@/components/modals/PopupModal';
import { VaccinesIcon } from '@/components/icons';
import { useTheme } from '@/theme';

interface DeleteVaccineModalProps {
  visible:       boolean;
  vaccineName:   string;
  onKeep:        () => void;
  onConfirm:     () => void;
  isSubmitting?: boolean;
}

export const DeleteVaccineModal: React.FC<DeleteVaccineModalProps> = ({
  visible,
  vaccineName,
  onKeep,
  onConfirm,
  isSubmitting = false,
}) => {
  const theme = useTheme();

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<VaccinesIcon size={38} color={theme.colors.accent} variant={theme.mode} />}
      title="Delete Vaccine?"
      description="This vaccine record will be permanently removed."
      infoRow={{
        title: vaccineName,
        subtitle: 'Vaccine record',
        fallbackInitials: vaccineName.slice(0, 2),
      }}
      secondaryAction={{
        label: 'Keep',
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
