import React from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();

  return (
    <PopupModal
      visible={visible}
      variant="secondary"
      icon={<MyPetsIcon size={38} color={theme.colors.secondary} variant={theme.mode} />}
      title={t('pets.deletePetTitle')}
      description={t('pets.deletePetDescription', { name: petName })}
      infoRow={{
        title:            petName,
        subtitle:         petSpecies,
        fallbackInitials: petName.slice(0, 2),
      }}
      secondaryAction={{
        label:    t('pets.keepPet'),
        onPress:  onKeep,
        tone:     'secondary',
        disabled: isSubmitting,
      }}
      primaryAction={{
        label:    t('common.delete'),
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
