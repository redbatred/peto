import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '@/lib/goBack';

import { useDialog } from '@/components/feedback/DialogProvider';
import {
  useBusinessChatThread,
  useSendBusinessMessage,
  useSendBusinessMediaMessage,
  useSetBusinessBlock,
  useBusinessReport,
} from '@/features/chat/hooks';
import { ChatThreadView } from '@/features/chat/components/ChatThreadView';
import { useRealtimeStore, presenceKey } from '@/lib/realtime/realtimeStore';
import type { ReportReason } from '@/types';

export const BusinessChatScreen: React.FC = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);

  const { data, isLoading } = useBusinessChatThread(conversationId);
  const { mutate: send, isPending } = useSendBusinessMessage(conversationId);
  const { sendMedia, sendFile, retryMedia } = useSendBusinessMediaMessage(conversationId);
  const { mutate: setBlock } = useSetBusinessBlock(conversationId);
  const { mutate: report } = useBusinessReport();
  const dialog = useDialog();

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
            title: 'Report submitted',
            message: 'Thanks, our team will review this.',
            tone: 'success',
          }),
      },
    );
  };

  const handleBlock = async () => {
    if (
      await dialog.confirm({
        title: 'Block customer?',
        message: 'You won’t be able to message each other until you unblock.',
        confirmLabel: 'Block',
        tone: 'danger',
      })
    ) {
      setBlock(true);
    }
  };

  return (
    <ChatThreadView
      title={customer?.fullName ?? 'Customer'}
      subtitle="Customer"
      avatarName={customer?.fullName ?? 'Customer'}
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
      onRetryMedia={retryMedia}
      onBack={() => goBack(router)}
      blocked={data?.blocked}
      blockedByMe={data?.blockedByMe}
      onReport={handleReport}
      onBlock={handleBlock}
      onUnblock={() => setBlock(false)}
    />
  );
};
