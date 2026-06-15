import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { AppText } from '@/components/typography/AppText';
import type { ChatMessage, ChatSender } from '@/types';

const QUICK_EMOJI = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface MessageActionsSheetProps {
  message: ChatMessage;
  isMine: boolean;
  meSide: ChatSender;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onStar: (starred: boolean) => void;
  onForward: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/**
 * WhatsApp-style long-press menu: a quick-reaction row plus actions. Built on the
 * shared BottomSheet. Each action closes the sheet first, then runs (so a follow-
 * up sheet/dialog - forward, delete confirm - opens cleanly).
 */
export const MessageActionsSheet: React.FC<MessageActionsSheetProps> = ({
  message,
  isMine,
  meSide,
  onClose,
  onReact,
  onReply,
  onCopy,
  onStar,
  onForward,
  onEdit,
  onDelete,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const myReaction = message.reactions?.find((r) => r.senderType === meSide)?.emoji;
  const hasText = message.body.trim().length > 0;
  const canEdit = isMine && hasText && !message.mediaUrl;

  const run = (fn: () => void) => () => { onClose(); fn(); };

  const Row: React.FC<{ icon: React.ReactNode; label: string; onPress: () => void; danger?: boolean }> = ({
    icon, label, onPress, danger,
  }) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surface : 'transparent' }]}
    >
      <View style={styles.rowIcon}>{icon}</View>
      <AppText variant="body" style={{ color: danger ? theme.colors.danger : theme.colors.textPrimary }}>
        {label}
      </AppText>
    </Pressable>
  );

  const iconColor = theme.colors.textSecondary;

  return (
    <BottomSheet onClose={onClose}>
      {/* Quick reactions */}
      <View style={[styles.reactionBar, { borderColor: theme.colors.border }]}>
        {QUICK_EMOJI.map((emoji) => {
          const active = myReaction === emoji;
          return (
            <Pressable
              key={emoji}
              onPress={run(() => onReact(emoji))}
              accessibilityRole="button"
              style={[styles.emojiBtn, active ? { backgroundColor: theme.colors.primarySoft } : null]}
            >
              <AppText style={styles.emoji}>{emoji}</AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 6 }}>
        <Row icon={<Feather name="corner-up-left" size={20} color={iconColor} />} label={t('chat.reply')} onPress={run(onReply)} />
        {hasText ? (
          <Row icon={<Feather name="copy" size={20} color={iconColor} />} label={t('chat.copy')} onPress={run(onCopy)} />
        ) : null}
        <Row
          icon={<Ionicons name={message.starred ? 'star' : 'star-outline'} size={20} color={iconColor} />}
          label={message.starred ? t('chat.unstar') : t('chat.star')}
          onPress={run(() => onStar(!message.starred))}
        />
        <Row icon={<Feather name="corner-up-right" size={20} color={iconColor} />} label={t('chat.forward')} onPress={run(onForward)} />
        {canEdit ? (
          <Row icon={<Feather name="edit-2" size={20} color={iconColor} />} label={t('chat.edit')} onPress={run(onEdit)} />
        ) : null}
        <Row icon={<Feather name="trash-2" size={20} color={theme.colors.danger} />} label={t('chat.delete')} onPress={run(onDelete)} danger />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  reactionBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  emojiBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 26, lineHeight: 32 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4, borderRadius: 10 },
  rowIcon: { width: 34, alignItems: 'center', marginRight: 8 },
});
