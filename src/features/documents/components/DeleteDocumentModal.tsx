import React from 'react';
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

  return (
    <PopupModal
      visible={visible}
      variant="main"
      icon={<StoreRecordsIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title="Delete Document?"
      description="This document will be permanently removed."
      infoRow={{
        title:            documentName || 'Document',
        subtitle:         'Document',
        fallbackInitials: (documentName || 'DC').slice(0, 2).toUpperCase(),
      }}
      secondaryAction={{
        label:    'Keep',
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
