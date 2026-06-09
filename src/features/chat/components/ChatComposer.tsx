import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { usePickMedia } from '@/hooks/usePickMedia';
import { usePickDocument } from '@/hooks/usePickDocument';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { useDialog } from '@/components/feedback/DialogProvider';
import type { PickedFile } from '@/features/chat/createChatHooks';
import type { ChatMessage, ChatSender } from '@/types';

function fmtClock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

interface ChatComposerProps {
  onSend: (body: string) => void;
  /**
   * Optimistically send a picked photo/video. Fire-and-forget: the upload runs
   * in the background and its progress is shown on the chat bubble itself.
   */
  onSendMedia?: (localUri: string, mediaType: 'image' | 'video') => void;
  /** Send a picked document/file. */
  onSendFile?: (file: PickedFile) => void;
  /** Send a recorded voice message (local audio uri). */
  onSendVoice?: (localUri: string) => void;
  /** Message being replied to (shows a quoted preview above the input). */
  replyTo?: ChatMessage | null;
  onCancelReply?: () => void;
  /** Other party's display name (for the reply author label). */
  peerName?: string;
  /** Viewer's own side (to label "You" vs the peer in the reply preview). */
  meSide?: ChatSender;
  disabled?: boolean;
  /** Fired true while typing, false after a short idle or on send. */
  onTyping?: (typing: boolean) => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  onSend,
  onSendMedia,
  onSendFile,
  onSendVoice,
  replyTo,
  onCancelReply,
  peerName,
  meSide,
  disabled,
  onTyping,
}) => {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pickMedia = usePickMedia();
  const pickDocument = usePickDocument();
  const dialog = useDialog();
  const voice = useVoiceRecorder();
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canSend = text.trim().length > 0 && !disabled;

  const handleAttach = async () => {
    if (!onSendMedia && !onSendFile) return;
    // With both available, let the user choose; otherwise go straight in.
    let choice: string | null = onSendMedia ? 'media' : 'file';
    if (onSendMedia && onSendFile) {
      choice = await dialog.choose({
        title: 'Attach',
        options: [
          { label: 'Photo or Video', value: 'media' },
          { label: 'Document', value: 'file' },
        ],
      });
    }
    if (choice === 'media' && onSendMedia) {
      const picked = await pickMedia();
      if (picked) onSendMedia(picked.uri, picked.mediaType);
    } else if (choice === 'file' && onSendFile) {
      const file = await pickDocument();
      if (file) onSendFile(file);
    }
  };

  // ── Voice recording ────────────────────────────────────────────────────────
  const pulse = useSharedValue(1);
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const startRecording = async () => {
    const ok = await voice.start();
    if (!ok) {
      void dialog.alert({ title: 'Microphone needed', message: 'Allow microphone access in Settings to send voice messages.', tone: 'danger' });
      return;
    }
    setElapsed(0);
    setRecording(true);
    pulse.value = withRepeat(withTiming(0.25, { duration: 600 }), -1, true);
    recTimer.current = setInterval(() => setElapsed((e) => e + 200), 200);
  };

  const stopTimer = () => {
    if (recTimer.current) { clearInterval(recTimer.current); recTimer.current = null; }
    pulse.value = 1;
  };

  const cancelRecording = async () => {
    stopTimer();
    setRecording(false);
    await voice.stop();
  };

  const sendRecording = async () => {
    stopTimer();
    setRecording(false);
    const uri = await voice.stop();
    if (uri && elapsed >= 500) onSendVoice?.(uri);
  };

  useEffect(() => () => { if (recTimer.current) clearInterval(recTimer.current); }, []);

  const stopTyping = () => {
    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
    onTyping?.(false);
  };

  const handleChange = (v: string) => {
    setText(v);
    if (!onTyping) return;
    onTyping(v.trim().length > 0);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => onTyping(false), 2_500);
  };

  // Clear the typing state if the composer unmounts mid-type.
  useEffect(() => () => { if (idleTimer.current) clearTimeout(idleTimer.current); }, []);

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText('');
    stopTyping();
  };

  const replyAuthor = replyTo
    ? replyTo.senderType === meSide ? 'You' : (peerName ?? 'Them')
    : '';
  const replySnippet = replyTo
    ? replyTo.body.trim().length > 0
      ? replyTo.body.trim()
      : replyTo.mediaType === 'video'
        ? 'Video'
        : replyTo.mediaType === 'image'
          ? 'Photo'
          : 'Message'
    : '';

  return (
    <View>
      {replyTo ? (
        <View style={[styles.replyBar, { backgroundColor: theme.colors.surface, marginHorizontal: 8, borderRadius: 12, marginTop: 4 }]}>
          <View style={[styles.replyAccent, { backgroundColor: theme.colors.primary }]} />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" numberOfLines={1} style={{ color: theme.colors.primary, fontWeight: '700' }}>
              Replying to {replyAuthor}
            </AppText>
            <View style={styles.replySnippetRow}>
              {replyTo.mediaType ? (
                <Feather
                  name={replyTo.mediaType === 'video' ? 'video' : 'image'}
                  size={12}
                  color={theme.colors.textSecondary}
                  style={{ marginRight: 4 }}
                />
              ) : null}
              <AppText variant="caption" color="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
                {replySnippet}
              </AppText>
            </View>
          </View>
          <Pressable onPress={onCancelReply} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cancel reply" style={styles.replyClose}>
            <Feather name="x" size={18} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {recording ? (
        <View style={[styles.recBar, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}>
          <Pressable onPress={cancelRecording} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cancel recording" style={styles.recCancel}>
            <Feather name="trash-2" size={20} color={theme.colors.danger} />
          </Pressable>
          <Animated.View style={[styles.recDot, dotStyle]} />
          <AppText variant="body" style={{ color: theme.colors.textPrimary }}>{fmtClock(elapsed)}</AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginLeft: 10, flex: 1 }}>Recording…</AppText>
        </View>
      ) : (
        <>
          {onSendMedia || onSendFile ? (
            <Pressable
              onPress={handleAttach}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel="Attach a photo, video, or document"
              style={[styles.attachBtn, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}
            >
              <Feather name="paperclip" size={20} color={theme.colors.primary} />
            </Pressable>
          ) : null}

          <View style={[styles.inputWrap, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}>
            <TextInput
              value={text}
              onChangeText={handleChange}
              onBlur={stopTyping}
              placeholder="Type a message…"
              placeholderTextColor={theme.colors.textTertiary}
              style={[styles.input, { color: theme.colors.textPrimary }]}
              multiline
              onSubmitEditing={submit}
              returnKeyType="send"
              blurOnSubmit={false}
            />
          </View>
        </>
      )}

      {/* Trailing action: send (typing / recording) or mic (idle, empty). */}
      {canSend || recording ? (
        <Pressable
          onPress={recording ? sendRecording : submit}
          accessibilityRole="button"
          accessibilityLabel="Send"
          style={[styles.sendBtn, { backgroundColor: theme.colors.primary }]}
        >
          <Feather name="send" size={18} color={theme.colors.textOnPrimary} />
        </Pressable>
      ) : onSendVoice ? (
        <Pressable
          onPress={startRecording}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Record voice message"
          style={[styles.sendBtn, { backgroundColor: theme.colors.primary }]}
        >
          <Feather name="mic" size={19} color={theme.colors.textOnPrimary} />
        </Pressable>
      ) : (
        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityLabel="Send message"
          style={[styles.sendBtn, { backgroundColor: theme.colors.disabled }]}
        >
          <Feather name="send" size={18} color={theme.colors.disabledText} />
        </Pressable>
      )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  replyAccent: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
  },
  replySnippetRow: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  replyClose: { padding: 4 },
  recBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 44,
    gap: 10,
  },
  recCancel: { padding: 2 },
  recDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#E5484D' },
  inputWrap: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  input: {
    fontSize: 15,
    maxHeight: 120,
    paddingTop: 4,
    paddingBottom: 4,
  },
  attachBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
