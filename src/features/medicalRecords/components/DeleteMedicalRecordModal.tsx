import React from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<HealthRecordsIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title={t('care.deleteRecordTitle')}
      description={t('care.deleteRecordDesc')}
      infoRow={{
        title: recordTitle,
        subtitle: t('care.medicalRecord'),
        fallbackInitials: recordTitle.slice(0, 2),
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
