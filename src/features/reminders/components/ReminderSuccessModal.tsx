import React from 'react';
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
  title = 'Reminder Set',
  onDone,
}) => {
  const theme = useTheme();

  return (
    <PopupModal
      visible={visible}
      variant="success"
      icon={<RemindersIcon size={38} color={theme.colors.primary} variant={theme.mode} />}
      title={title}
      description="Great job! We'll remind you right on time."
      primaryAction={{
        label: 'Done',
        onPress: onDone,
        tone: 'primary',
      }}
      onClose={onDone}
      dismissOnBackdropPress={false}
    />
  );
};
