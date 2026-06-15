import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useDialog } from '@/components/feedback/DialogProvider';
import { ConversationRow } from './ConversationRow';
import { ConversationActionsSheet } from './ConversationActionsSheet';

/** Normalized row the list renders, regardless of which side built it. */
export interface ConversationListItem {
  id: string;
  title: string;
  avatarName: string;
  avatarUri?: string | null;
  lastMessage?: string | null;
  lastMessageAt: string;
  unreadCount: number;
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
  markedUnread?: boolean;
}

interface ConversationListViewProps {
  items: ConversationListItem[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  isRefetching: boolean;
  onOpen: (id: string) => void;
  /** Conversation-list actions (pin/mute/archive/mark-unread + clear). */
  actions: {
    setFlags: (id: string, flags: { pinned?: boolean; muted?: boolean; archived?: boolean; unread?: boolean }) => void;
    clear: (id: string) => void;
  };
  emptyTitle: string;
  emptyDescription: string;
}

/**
 * Shared conversation list: search, pinned-first ordering, an Archived section,
 * and long-press actions. Used by both the consumer and business message lists.
 */
export const ConversationListView: React.FC<ConversationListViewProps> = ({
  items, isLoading, isError, refetch, isRefetching, onOpen, actions, emptyTitle, emptyDescription,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const dialog = useDialog();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [actionItem, setActionItem] = useState<ConversationListItem | null>(null);

  const q = query.trim().toLowerCase();
  const archivedCount = useMemo(() => items.filter((c) => c.archived).length, [items]);

  // Filter by the search query, then split active vs archived. The server already
  // returns pinned-first, newest-next; keep that order.
  const visible = useMemo(() => {
    const matched = q ? items.filter((c) => c.title.toLowerCase().includes(q)) : items;
    return matched.filter((c) => (showArchived ? c.archived : !c.archived));
  }, [items, q, showArchived]);

  const confirmDelete = async (item: ConversationListItem) => {
    if (await dialog.confirm({
      title: t('chat.deleteChatTitle'),
      message: t('chat.deleteChatDesc'),
      confirmLabel: t('chat.delete'),
      tone: 'danger',
    })) {
      actions.clear(item.id);
    }
  };

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={refetch} />;

  const effectiveUnread = (c: ConversationListItem) => c.unreadCount > 0 || !!c.markedUnread;

  return (
    <>
      {/* Search */}
      <View style={[styles.searchBar, { backgroundColor: theme.colors.surface }]}>
        <Feather name="search" size={16} color={theme.colors.textTertiary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('chat.searchConversations')}
          placeholderTextColor={theme.colors.textTertiary}
          style={[styles.searchInput, { color: theme.colors.textPrimary }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <Feather name="x" size={16} color={theme.colors.textTertiary} />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <ConversationRow
            conversationId={item.id}
            title={item.title}
            avatarName={item.avatarName}
            avatarUri={item.avatarUri}
            lastMessage={item.lastMessage}
            lastMessageAt={item.lastMessageAt}
            unreadCount={item.unreadCount}
            pinned={item.pinned}
            muted={item.muted}
            markedUnread={item.markedUnread}
            onPress={() => onOpen(item.id)}
            onLongPress={() => setActionItem(item)}
          />
        )}
        ListHeaderComponent={
          // An "Archived" row appears above the active list (toggles the section).
          archivedCount > 0 && !q ? (
            <Pressable
              onPress={() => setShowArchived((v) => !v)}
              style={({ pressed }) => [styles.archiveRow, { backgroundColor: pressed ? theme.colors.surface : 'transparent', borderBottomColor: theme.colors.divider }]}
              accessibilityRole="button"
            >
              <Feather name="archive" size={18} color={theme.colors.textSecondary} />
              <AppText variant="body" style={{ flex: 1 }} color="secondary">
                {showArchived ? t('chat.hideArchived') : t('chat.archived')}
              </AppText>
              <AppText variant="bodySm" color="tertiary">{archivedCount}</AppText>
              <Feather name={showArchived ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.textTertiary} />
            </Pressable>
          ) : null
        }
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
        }
        contentContainerStyle={visible.length === 0 ? styles.emptyContent : undefined}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <EmptyState
            icon={<Feather name="message-circle" size={28} color={theme.colors.primary} />}
            title={showArchived ? t('chat.noArchived') : emptyTitle}
            description={showArchived ? t('chat.noArchivedDesc') : emptyDescription}
          />
        }
      />

      {actionItem ? (
        <ConversationActionsSheet
          title={actionItem.title}
          state={{
            pinned: actionItem.pinned,
            muted: actionItem.muted,
            archived: actionItem.archived,
            unread: effectiveUnread(actionItem),
          }}
          onTogglePin={() => actions.setFlags(actionItem.id, { pinned: !actionItem.pinned })}
          onToggleMute={() => actions.setFlags(actionItem.id, { muted: !actionItem.muted })}
          onToggleArchive={() => actions.setFlags(actionItem.id, { archived: !actionItem.archived })}
          onToggleUnread={() => actions.setFlags(actionItem.id, { unread: !effectiveUnread(actionItem) })}
          onDelete={() => confirmDelete(actionItem)}
          onClose={() => setActionItem(null)}
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  archiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
});
