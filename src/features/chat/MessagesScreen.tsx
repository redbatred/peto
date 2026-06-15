import React from 'react';
import { useTranslation } from 'react-i18next';
import { goBack } from '@/lib/goBack';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '@/theme';
import { Header } from '@/components/layout/Header';
import { EmptyState } from '@/components/feedback/EmptyState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { useConversations } from './hooks';
import { ConversationRow } from './components/ConversationRow';
import { messagePreview } from './messagePreview';

export const MessagesScreen: React.FC = () => {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useConversations();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.headerWrap}>
        <Header title={t('chat.messagesTitle')} onBack={() => goBack(router)} />
      </View>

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
              title={item.clinic.name}
              avatarName={item.clinic.name}
              avatarUri={item.clinic.imageUrl}
              lastMessage={messagePreview(item.lastMessage)}
              lastMessageAt={item.lastMessageAt}
              unreadCount={item.unreadCount}
              onPress={() => router.push(`/chat/${item.id}` as never)}
            />
          )}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
          }
          contentContainerStyle={(data ?? []).length === 0 ? styles.emptyContent : undefined}
          ListEmptyComponent={
            <EmptyState
              icon={<Feather name="message-circle" size={28} color={theme.colors.primary} />}
              title={t('chat.noConversations')}
              description={t('chat.noConversationsDesc')}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerWrap: { paddingHorizontal: 16 },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
});
