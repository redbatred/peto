import React from 'react';
import { PopupModal } from '@/components/modals/PopupModal';
import { HealthRecordsIcon } from '@/components/icons';
import { useTheme } from '@/theme';

interface DeleteMedicalRecordModalProps {
  visible:       boolean;
  recordTitle:   string;
  onKeep:        () => void;
  onConfirm:     () => void;
  isSubmitting?: boolean;
}

export const DeleteMedicalRecordModal: React.FC<DeleteMedicalRecordModalProps> = ({
  visible,
  recordTitle,
  onKeep,
  onConfirm,
  isSubmitting = false,
}) => {
  const theme = useTheme();

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<HealthRecordsIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title="Delete Record?"
      description="This medical record will be permanently removed."
      infoRow={{
        title: recordTitle,
        subtitle: 'Medical record',
        fallbackInitials: recordTitle.slice(0, 2),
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
