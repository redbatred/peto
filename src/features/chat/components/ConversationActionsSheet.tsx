import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';

export interface ConversationActionsState {
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
  /** Effective unread (real unread count > 0 OR marked-unread). */
  unread?: boolean;
}

interface ConversationActionsSheetProps {
  title: string;
  state: ConversationActionsState;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onToggleUnread: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Long-press actions for a conversation row (shared by client + business lists). */
export const ConversationActionsSheet: React.FC<ConversationActionsSheetProps> = ({
  title, state, onTogglePin, onToggleMute, onToggleArchive, onToggleUnread, onDelete, onClose,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const Row: React.FC<{ icon: React.ComponentProps<typeof Feather>['name']; label: string; danger?: boolean; onPress: () => void }> = ({
    icon, label, danger, onPress,
  }) => (
    <Pressable
      onPress={() => { onClose(); onPress(); }}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surface : 'transparent' }]}
      accessibilityRole="button"
    >
      <Feather name={icon} size={18} color={danger ? theme.colors.danger : theme.colors.textPrimary} />
      <AppText variant="body" style={{ color: danger ? theme.colors.danger : theme.colors.textPrimary }}>{label}</AppText>
    </Pressable>
  );

  return (
    <BottomSheet onClose={onClose}>
      <AppText variant="h4" numberOfLines={1} style={styles.title}>{title}</AppText>
      <Row icon="bookmark" label={state.pinned ? t('chat.unpinChat') : t('chat.pinChat')} onPress={onTogglePin} />
      <Row icon={state.muted ? 'bell' : 'bell-off'} label={state.muted ? t('chat.unmuteChat') : t('chat.muteChat')} onPress={onToggleMute} />
      <Row icon={state.unread ? 'check-circle' : 'circle'} label={state.unread ? t('chat.markRead') : t('chat.markUnread')} onPress={onToggleUnread} />
      <Row icon="archive" label={state.archived ? t('chat.unarchiveChat') : t('chat.archiveChat')} onPress={onToggleArchive} />
      <Row icon="trash-2" label={t('chat.deleteChat')} danger onPress={onDelete} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  title: { marginBottom: 8, paddingHorizontal: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
});
