import React from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<VaccinesIcon size={38} color={theme.colors.accent} variant={theme.mode} />}
      title={t('care.deleteVaccineTitle')}
      description={t('care.deleteVaccineDesc')}
      infoRow={{
        title: vaccineName,
        subtitle: t('care.vaccineRecord'),
        fallbackInitials: vaccineName.slice(0, 2),
      }}
      secondaryAction={{
        label: t('care.keep'),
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
