import React from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useBusinessConversations } from '@/features/chat/hooks';
import { ConversationRow } from '@/features/chat/components/ConversationRow';
import { messagePreview } from '@/features/chat/messagePreview';
import { BusinessHeader } from './components/BusinessHeader';

export const BusinessMessagesScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useBusinessConversations();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <BusinessHeader title={t('business.messagesTitle')} backMode onLeftPress={() => goBack(router)} />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <ConversationRow
              conversationId={item.id}
              title={item.customer.fullName}
              avatarName={item.customer.fullName}
              avatarUri={item.customer.avatarUrl}
              lastMessage={messagePreview(item.lastMessage)}
              lastMessageAt={item.lastMessageAt}
              unreadCount={item.unreadCount}
              onPress={() => router.push(`/business-chat/${item.id}` as never)}
            />
          )}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
          }
          contentContainerStyle={(data ?? []).length === 0 ? styles.emptyContent : undefined}
          ListEmptyComponent={
            <EmptyState
              icon={<Feather name="message-circle" size={28} color={theme.colors.primary} />}
              title={t('business.messagesEmptyTitle')}
              description={t('business.messagesEmptyDescription')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
});
