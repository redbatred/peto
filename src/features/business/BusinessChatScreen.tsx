import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '@/lib/goBack';
import { setActiveConversation } from '@/lib/notifications/activeConversation';

import { useDialog } from '@/components/feedback/DialogProvider';
import {
  useBusinessChatThread,
  useSendBusinessMessage,
  useSendBusinessMediaMessage,
  useSetBusinessBlock,
  useBusinessReport,
  useBusinessConversations,
  useBusinessLoadOlder,
  useBusinessMessageActions,
  useBusinessStarredMessages,
} from '@/features/chat/hooks';
import { ChatThreadView } from '@/features/chat/components/ChatThreadView';
import type { ForwardTarget } from '@/features/chat/components/ForwardSheet';
import { useRealtimeStore, presenceKey } from '@/lib/realtime/realtimeStore';
import type { ReportReason } from '@/types';

export const BusinessChatScreen: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);

  // Suppress this conversation's own push notifications while it's on screen.
  useFocusEffect(
    useCallback(() => {
      setActiveConversation(conversationId);
      return () => setActiveConversation(null);
    }, [conversationId]),
  );

  const { data, isLoading } = useBusinessChatThread(conversationId);
  const { mutate: send, isPending } = useSendBusinessMessage(conversationId);
  const { sendMedia, sendFile, sendLocation, retryMedia } = useSendBusinessMediaMessage(conversationId);
  const { mutate: setBlock } = useSetBusinessBlock(conversationId);
  const { mutate: report } = useBusinessReport();
  const messageActions = useBusinessMessageActions(conversationId);
  const loadOlder = useBusinessLoadOlder(conversationId);
  const loadStarred = useBusinessStarredMessages(conversationId);
  const { data: conversations } = useBusinessConversations();
  const dialog = useDialog();

  const forwardTargets: ForwardTarget[] = (conversations ?? [])
    .filter((c) => c.id !== conversationId)
    .map((c) => ({ id: c.id, title: c.customer?.fullName ?? t('business.chatCustomer'), avatarUrl: c.customer?.avatarUrl }));

  const customer = data?.customer;
  const customerOnline = useRealtimeStore((s) =>
    customer ? !!s.presence[presenceKey('user', customer.id)] : false,
  );

  const handleReport = (reason: ReportReason) => {
    report(
      { targetType: 'user', targetId: customer?.id ?? conversationId, reason },
      {
        onSuccess: () =>
          void dialog.alert({
            title: t('business.reportSubmittedTitle'),
            message: t('business.reportSubmittedMessage'),
            tone: 'success',
          }),
      },
    );
  };

  const handleBlock = async () => {
    if (
      await dialog.confirm({
        title: t('business.chatBlockTitle'),
        message: t('business.chatBlockMessage'),
        confirmLabel: t('business.chatBlockConfirm'),
        tone: 'danger',
      })
    ) {
      setBlock(true);
    }
  };

  return (
    <ChatThreadView
      title={customer?.fullName ?? t('business.chatCustomer')}
      subtitle={t('business.chatCustomer')}
      avatarName={customer?.fullName ?? t('business.chatCustomer')}
      avatarUri={customer?.avatarUrl}
      conversationId={conversationId}
      online={customerOnline}
      messages={data?.messages ?? []}
      meSide="business"
      isLoading={isLoading}
      isSending={isPending}
      onSend={(body, replyTo) => send({ body, replyTo })}
      onSendMedia={sendMedia}
      onSendFile={sendFile}
      onSendLocation={sendLocation}
      onRetryMedia={retryMedia}
      onBack={() => goBack(router)}
      blocked={data?.blocked}
      blockedByMe={data?.blockedByMe}
      onReport={handleReport}
      onBlock={handleBlock}
      onUnblock={() => setBlock(false)}
      actions={messageActions}
      onLoadOlder={loadOlder}
      hasMore={data?.hasMore}
      forwardTargets={forwardTargets}
      chatRoutePrefix="/business-chat"
      onLoadStarred={loadStarred}
      firstUnreadId={data?.firstUnreadId}
    />
  );
};
