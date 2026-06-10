import React from 'react';
import { useTranslation } from 'react-i18next';
import { PopupModal } from '@/components/modals/PopupModal';
import { RemindersIcon } from '@/components/icons';
import { useTheme } from '@/theme';

interface ReminderSuccessModalProps {
  visible: boolean;
  title?:  string;
  onDone:  () => void;
}

export const ReminderSuccessModal: React.FC<ReminderSuccessModalProps> = ({
  visible,
  title,
  onDone,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <PopupModal
      visible={visible}
      variant="success"
      icon={<RemindersIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title={title ?? t('care.reminderSet')}
      description={t('care.reminderSuccessDesc')}
      primaryAction={{
        label: t('common.done'),
        onPress: onDone,
        tone: 'primary',
      }}
      onClose={onDone}
      dismissOnBackdropPress={false}
    />
  );
};
