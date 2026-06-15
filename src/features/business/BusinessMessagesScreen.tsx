import React from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useTheme } from '@/theme';
import { useBusinessConversations, useBusinessConversationActions } from '@/features/chat/hooks';
import { ConversationListView, type ConversationListItem } from '@/features/chat/components/ConversationListView';
import { messagePreview } from '@/features/chat/messagePreview';
import { BusinessHeader } from './components/BusinessHeader';

export const BusinessMessagesScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useBusinessConversations();
  const actions = useBusinessConversationActions();

  const items: ConversationListItem[] = (data ?? []).map((c) => ({
    id: c.id,
    title: c.customer.fullName,
    avatarName: c.customer.fullName,
    avatarUri: c.customer.avatarUrl,
    lastMessage: messagePreview(c.lastMessage),
    lastMessageAt: c.lastMessageAt,
    unreadCount: c.unreadCount,
    pinned: c.pinned,
    muted: c.muted,
    archived: c.archived,
    markedUnread: c.markedUnread,
  }));

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <BusinessHeader title={t('business.messagesTitle')} backMode onLeftPress={() => goBack(router)} />

      <ConversationListView
        items={items}
        isLoading={isLoading}
        isError={isError}
        refetch={refetch}
        isRefetching={isRefetching}
        onOpen={(id) => router.push(`/business-chat/${id}` as never)}
        actions={actions}
        emptyTitle={t('business.messagesEmptyTitle')}
        emptyDescription={t('business.messagesEmptyDescription')}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
});
