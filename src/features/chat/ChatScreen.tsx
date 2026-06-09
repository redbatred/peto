import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '@/lib/goBack';

import { useDialog } from '@/components/feedback/DialogProvider';
import { useChatThread, useSendMessage, useSendMediaMessage, useSetBlock, useReport } from './hooks';
import { ChatThreadView } from './components/ChatThreadView';
import { useRealtimeStore, presenceKey } from '@/lib/realtime/realtimeStore';
import type { ReportReason } from '@/types';

const KIND_LABEL: Record<string, string> = {
  vet: 'Veterinary clinic',
  grooming: 'Grooming salon',
  both: 'Vet & grooming',
};

export const ChatScreen: React.FC = () => {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);

  const { data, isLoading } = useChatThread(conversationId);
  const { mutate: send, isPending } = useSendMessage(conversationId);
  const { sendMedia, sendFile, retryMedia } = useSendMediaMessage(conversationId);
  const { mutate: setBlock } = useSetBlock(conversationId);
  const { mutate: report } = useReport();
  const dialog = useDialog();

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
        title: 'Block clinic?',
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
      title={clinic?.name ?? 'Clinic'}
      subtitle={clinic ? KIND_LABEL[clinic.kind] : undefined}
      avatarName={clinic?.name ?? 'Clinic'}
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
