import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatDistanceToNowStrict } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { useDraft } from '@/store/chatDraftStore';
import { Avatar } from './Avatar';

interface ConversationRowProps {
  conversationId: string;
  title: string;
  avatarName: string;
  avatarUri?: string | null;
  lastMessage?: string | null;
  lastMessageAt: string;
  unreadCount: number;
  onPress: () => void;
  onLongPress?: () => void;
  pinned?: boolean;
  muted?: boolean;
  /** "Marked as unread" with no real new messages (shows a dot). */
  markedUnread?: boolean;
}

export const ConversationRow: React.FC<ConversationRowProps> = ({
  conversationId,
  title,
  avatarName,
  avatarUri,
  lastMessage,
  lastMessageAt,
  unreadCount,
  onPress,
  onLongPress,
  pinned,
  muted,
  markedUnread,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasCount = unreadCount > 0;
  const showUnread = hasCount || !!markedUnread;
  const draft = useDraft(conversationId);

  const when = (() => {
    try { return formatDistanceToNowStrict(new Date(lastMessageAt), { addSuffix: false }); }
    catch { return ''; }
  })();

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={300}
      accessibilityRole="button"
      accessibilityLabel={t('chat.conversationWith', { name: title })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.colors.surface : 'transparent' },
      ]}
    >
      <Avatar name={avatarName} uri={avatarUri} size={52} />
      <View style={styles.middle}>
        <AppText variant="body" weight="600" numberOfLines={1}>{title}</AppText>
        {draft ? (
          <AppText variant="bodySm" numberOfLines={1} style={{ marginTop: 2 }}>
            <AppText variant="bodySm" style={{ color: theme.colors.danger, fontWeight: '600' }}>{t('chat.draftLabel')} </AppText>
            <AppText variant="bodySm" color="secondary">{draft}</AppText>
          </AppText>
        ) : (
          <AppText
            variant="bodySm"
            color={showUnread ? 'primary' : 'secondary'}
            numberOfLines={1}
            style={{ marginTop: 2, fontWeight: showUnread ? '600' : '400' }}
          >
            {lastMessage ?? t('chat.noMessagesYet')}
          </AppText>
        )}
      </View>
      <View style={styles.right}>
        <AppText variant="caption" color="tertiary">{when}</AppText>
        <View style={styles.metaIcons}>
          {muted ? (
            <Ionicons name="notifications-off" size={14} color={theme.colors.textTertiary} />
          ) : null}
          {pinned ? (
            <Ionicons name="pin" size={14} color={theme.colors.textTertiary} />
          ) : null}
          {hasCount ? (
            <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
              <AppText variant="caption" style={{ color: theme.colors.textOnPrimary, fontWeight: '700' }}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </AppText>
            </View>
          ) : markedUnread ? (
            <View style={[styles.dot, { backgroundColor: theme.colors.primary }]} />
          ) : (
            <View style={styles.badgeSpacer} />
          )}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  middle: { flex: 1 },
  right: { alignItems: 'flex-end', gap: 6 },
  metaIcons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  badgeSpacer: { height: 22 },
});
