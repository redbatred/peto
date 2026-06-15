import React, { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '@/lib/goBack';
import { setActiveConversation } from '@/lib/notifications/activeConversation';

import { useDialog } from '@/components/feedback/DialogProvider';
import {
  useChatThread, useSendMessage, useSendMediaMessage, useSetBlock, useReport,
  useConversations, useLoadOlder, useMessageActions, useStarredMessages,
} from './hooks';
import { ChatThreadView } from './components/ChatThreadView';
import type { ForwardTarget } from './components/ForwardSheet';
import { useRealtimeStore, presenceKey } from '@/lib/realtime/realtimeStore';
import type { ReportReason } from '@/types';

export const ChatScreen: React.FC = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const KIND_LABEL: Record<string, string> = {
    vet: t('chat.kindVet'),
    grooming: t('chat.kindGrooming'),
    both: t('chat.kindBoth'),
  };
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);

  // Mark this conversation active while it's on screen so its own push
  // notifications are suppressed (you're already reading it).
  useFocusEffect(
    useCallback(() => {
      setActiveConversation(conversationId);
      return () => setActiveConversation(null);
    }, [conversationId]),
  );

  const { data, isLoading } = useChatThread(conversationId);
  const { mutate: send, isPending } = useSendMessage(conversationId);
  const { sendMedia, sendFile, sendLocation, retryMedia } = useSendMediaMessage(conversationId);
  const { mutate: setBlock } = useSetBlock(conversationId);
  const { mutate: report } = useReport();
  const messageActions = useMessageActions(conversationId);
  const loadOlder = useLoadOlder(conversationId);
  const loadStarred = useStarredMessages(conversationId);
  const { data: conversations } = useConversations();
  const dialog = useDialog();

  // Forward targets: the user's other conversations (clinic name + avatar).
  const forwardTargets: ForwardTarget[] = (conversations ?? [])
    .filter((c) => c.id !== conversationId)
    .map((c) => ({ id: c.id, title: c.clinic.name, avatarUrl: c.clinic.imageUrl }));

  const clinic = data?.clinic;
  const clinicOnline = useRealtimeStore((s) =>
    clinic ? !!s.presence[presenceKey('clinic', clinic.id)] : false,
  );

  const handleReport = (reason: ReportReason) => {
    report(
      { targetType: 'clinic', targetId: clinic?.id ?? conversationId, reason },
      {
        onSuccess: () =>
          void dialog.alert({
            title: t('chat.reportSubmitted'),
            message: t('chat.reportSubmittedDesc'),
            tone: 'success',
          }),
      },
    );
  };

  const handleBlock = async () => {
    if (
      await dialog.confirm({
        title: t('chat.blockClinicTitle'),
        message: t('chat.blockConfirmDesc'),
        confirmLabel: t('chat.block'),
        tone: 'danger',
      })
    ) {
      setBlock(true);
    }
  };

  return (
    <ChatThreadView
      title={clinic?.name ?? t('chat.clinicFallback')}
      subtitle={clinic ? KIND_LABEL[clinic.kind] : undefined}
      avatarName={clinic?.name ?? t('chat.clinicFallback')}
      avatarUri={clinic?.imageUrl}
      conversationId={conversationId}
      online={clinicOnline}
      messages={data?.messages ?? []}
      meSide="user"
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
      onLoadStarred={loadStarred}
      firstUnreadId={data?.firstUnreadId}
    />
  );
};
