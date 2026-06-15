import React from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useTheme } from '@/theme';
import { Header } from '@/components/layout/Header';
import { useConversations, useConversationActions } from './hooks';
import { ConversationListView, type ConversationListItem } from './components/ConversationListView';
import { messagePreview } from './messagePreview';

export const MessagesScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useConversations();
  const actions = useConversationActions();

  const items: ConversationListItem[] = (data ?? []).map((c) => ({
    id: c.id,
    title: c.clinic.name,
    avatarName: c.clinic.name,
    avatarUri: c.clinic.imageUrl,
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
      <View style={styles.headerWrap}>
        <Header title={t('chat.messagesTitle')} onBack={() => goBack(router)} />
      </View>

      <ConversationListView
        items={items}
        isLoading={isLoading}
        isError={isError}
        refetch={refetch}
        isRefetching={isRefetching}
        onOpen={(id) => router.push(`/chat/${id}` as never)}
        actions={actions}
        emptyTitle={t('chat.noConversations')}
        emptyDescription={t('chat.noConversationsDesc')}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerWrap: { paddingHorizontal: 16 },
});
