import React from 'react';
import { useTranslation } from 'react-i18next';
import { PopupModal } from '@/components/modals/PopupModal';
import { StoreRecordsIcon } from '@/components/icons';
import { useTheme } from '@/theme';

interface DeleteDocumentModalProps {
  visible:       boolean;
  documentName:  string;
  onKeep:        () => void;
  onConfirm:     () => void;
  isSubmitting?: boolean;
}

export const DeleteDocumentModal: React.FC<DeleteDocumentModalProps> = ({
  visible,
  documentName,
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
      icon={<StoreRecordsIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title={t('care.deleteDocumentTitle')}
      description={t('care.deleteDocumentDesc')}
      infoRow={{
        title:            documentName || t('care.document'),
        subtitle:         t('care.document'),
        fallbackInitials: (documentName || 'DC').slice(0, 2).toUpperCase(),
      }}
      secondaryAction={{
        label:    t('care.keep'),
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
