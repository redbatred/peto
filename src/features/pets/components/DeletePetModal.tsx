import React from 'react';
import { PopupModal } from '@/components/modals/PopupModal';
import { MyPetsIcon } from '@/components/icons';
import { useTheme } from '@/theme';

interface DeletePetModalProps {
  visible:       boolean;
  petName:       string;
  petSpecies:    string;
  onKeep:        () => void;
  onConfirm:     () => void;
  isSubmitting?: boolean;
}

export const DeletePetModal: React.FC<DeletePetModalProps> = ({
  visible,
  petName,
  petSpecies,
  onKeep,
  onConfirm,
  isSubmitting = false,
}) => {
  const theme = useTheme();

  return (
    <PopupModal
      visible={visible}
      variant="secondary"
      icon={<MyPetsIcon size={38} color={theme.colors.secondary} variant={theme.mode} />}
      title="Delete Pet?"
      description={`This will permanently delete ${petName} and all their data. This cannot be undone.`}
      infoRow={{
        title:            petName,
        subtitle:         petSpecies,
        fallbackInitials: petName.slice(0, 2),
      }}
      secondaryAction={{
        label:    'Keep Pet',
        onPress:  onKeep,
        tone:     'secondary',
        disabled: isSubmitting,
      }}
      primaryAction={{
        label:    'Delete',
        onPress:  onConfirm,
        tone:     'danger',
        loading:  isSubmitting,
        disabled: isSubmitting,
      }}
      onClose={onKeep}
      closeDisabled={isSubmitting}
      dismissOnBackdropPress={!isSubmitting}
    />
  );
};
