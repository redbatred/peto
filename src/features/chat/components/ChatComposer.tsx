import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { usePickMedia, type PickMediaSource } from '@/hooks/usePickMedia';
import { usePickDocument } from '@/hooks/usePickDocument';
import { useVoiceRecorder } from '@/hooks/useVoiceRecorder';
import { useDialog } from '@/components/feedback/DialogProvider';
import { useChatDraftStore } from '@/store/chatDraftStore';
import { MAX_DOCUMENT_BYTES, formatBytes } from '@/lib/uploadLimits';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { LocationPickerSheet } from '@/features/maps/LocationPickerSheet';
import type { PickedFile } from '@/features/chat/createChatHooks';
import type { ChatMessage, ChatSender } from '@/types';

function fmtClock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

interface ChatComposerProps {
  onSend: (body: string) => void;
  /**
   * Optimistically send a picked photo/video with an optional caption. Fire-and-
   * forget: the upload runs in the background and its progress shows on the bubble.
   */
  onSendMedia?: (localUri: string, mediaType: 'image' | 'video', caption?: string) => void;
  /** Send a picked document/file. */
  onSendFile?: (file: PickedFile) => void;
  /** Send a recorded voice message (local audio uri). */
  onSendVoice?: (localUri: string) => void;
  /** Share a static location (picked on the in-app map). */
  onSendLocation?: (latitude: number, longitude: number) => void;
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
  /** Conversation id, used to persist/restore the unsent draft. */
  conversationId?: string;
  /** When set, the composer is editing this text (prefilled + "Editing" banner). */
  editing?: { body: string } | null;
  /** Save the edited text. */
  onSubmitEdit?: (body: string) => void;
  /** Cancel editing. */
  onCancelEdit?: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  onSend,
  onSendMedia,
  onSendFile,
  onSendVoice,
  onSendLocation,
  replyTo,
  onCancelReply,
  peerName,
  meSide,
  disabled,
  onTyping,
  conversationId,
  editing,
  onSubmitEdit,
  onCancelEdit,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pickMedia = usePickMedia();
  const pickDocument = usePickDocument();
  const dialog = useDialog();
  const voice = useVoiceRecorder();
  const [text, setText] = useState('');
  const [pendingMedia, setPendingMedia] = useState<{ uri: string; mediaType: 'image' | 'video' } | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canSend = (text.trim().length > 0 || !!pendingMedia) && !disabled;
  const isEditing = !!editing;

  // Edit mode prefills the message; otherwise restore the saved draft on open.
  useEffect(() => {
    if (editing) { setText(editing.body); return; }
    setText(conversationId ? useChatDraftStore.getState().drafts[conversationId] ?? '' : '');
  }, [editing, conversationId]);

  // Pick a photo/video from the given source and stage it so the user can add a
  // caption before sending (WhatsApp-style).
  const stageMedia = async (source: PickMediaSource) => {
    if (!onSendMedia) return;
    const picked = await pickMedia(source);
    if (picked) setPendingMedia({ uri: picked.uri, mediaType: picked.mediaType });
  };

  const sendPickedFile = (file: PickedFile | null) => {
    if (!file || !onSendFile) return;
    if (file.size > MAX_DOCUMENT_BYTES) {
      void dialog.alert({
        title: t('chat.fileTooLarge'),
        message: t('chat.fileTooLargeDesc', { max: formatBytes(MAX_DOCUMENT_BYTES), size: formatBytes(file.size) }),
        tone: 'danger',
      });
      return;
    }
    onSendFile(file);
  };

  const handleDocument = async () => { if (onSendFile) sendPickedFile(await pickDocument()); };
  const handleAudio = async () => { if (onSendFile) sendPickedFile(await pickDocument('audio/*')); };

  // ── Voice recording ────────────────────────────────────────────────────────
  const pulse = useSharedValue(1);
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const startRecording = async () => {
    const ok = await voice.start();
    if (!ok) {
      void dialog.alert({ title: t('chat.microphoneNeeded'), message: t('chat.microphoneNeededDesc'), tone: 'danger' });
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
    // Persist the draft (not while editing an existing message or captioning).
    if (conversationId && !editing && !pendingMedia) {
      useChatDraftStore.getState().setDraft(conversationId, v);
    }
    if (!onTyping) return;
    onTyping(v.trim().length > 0);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => onTyping(false), 2_500);
  };

  // Clear the typing state if the composer unmounts mid-type.
  useEffect(() => () => { if (idleTimer.current) clearTimeout(idleTimer.current); }, []);

  const submit = () => {
    if (!canSend) return;
    if (pendingMedia) {
      onSendMedia?.(pendingMedia.uri, pendingMedia.mediaType, text.trim() || undefined);
      setPendingMedia(null);
    } else if (isEditing) {
      onSubmitEdit?.(text.trim());
    } else {
      onSend(text.trim());
    }
    setText('');
    if (conversationId) useChatDraftStore.getState().clearDraft(conversationId);
    stopTyping();
  };

  const replyAuthor = replyTo
    ? replyTo.senderType === meSide ? t('chat.you') : (peerName ?? t('chat.them'))
    : '';
  const replySnippet = replyTo
    ? replyTo.body.trim().length > 0
      ? replyTo.body.trim()
      : replyTo.mediaType === 'video'
        ? t('chat.video')
        : replyTo.mediaType === 'image'
          ? t('chat.photo')
          : t('chat.message')
    : '';

  return (
    <View>
      {isEditing ? (
        <View style={[styles.replyBar, { backgroundColor: theme.colors.surface, marginHorizontal: 8, borderRadius: 12, marginTop: 4 }]}>
          <View style={[styles.replyAccent, { backgroundColor: theme.colors.primary }]} />
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <Feather name="edit-2" size={13} color={theme.colors.primary} style={{ marginRight: 6 }} />
            <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>
              {t('chat.editingMessage')}
            </AppText>
          </View>
          <Pressable onPress={onCancelEdit} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chat.cancelEdit')} style={styles.replyClose}>
            <Feather name="x" size={18} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}
      {replyTo && !isEditing ? (
        <View style={[styles.replyBar, { backgroundColor: theme.colors.surface, marginHorizontal: 8, borderRadius: 12, marginTop: 4 }]}>
          <View style={[styles.replyAccent, { backgroundColor: theme.colors.primary }]} />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" numberOfLines={1} style={{ color: theme.colors.primary, fontWeight: '700' }}>
              {t('chat.replyingTo', { name: replyAuthor })}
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
          <Pressable onPress={onCancelReply} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chat.cancelReply')} style={styles.replyClose}>
            <Feather name="x" size={18} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}

      {pendingMedia ? (
        <View style={[styles.replyBar, { backgroundColor: theme.colors.surface, marginHorizontal: 8, borderRadius: 12, marginTop: 4 }]}>
          {pendingMedia.mediaType === 'image' ? (
            <Image source={{ uri: pendingMedia.uri }} style={styles.pendingThumb} />
          ) : (
            <View style={[styles.pendingThumb, styles.pendingVideo]}>
              <Feather name="video" size={18} color="#fff" />
            </View>
          )}
          <AppText variant="caption" color="secondary" style={{ flex: 1, marginLeft: 10 }}>
            {pendingMedia.mediaType === 'image' ? t('chat.photo') : t('chat.video')}
          </AppText>
          <Pressable onPress={() => setPendingMedia(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.cancel')} style={styles.replyClose}>
            <Feather name="x" size={18} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {recording ? (
        <View style={[styles.recBar, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}>
          <Pressable onPress={cancelRecording} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('chat.cancelRecording')} style={styles.recCancel}>
            <Feather name="trash-2" size={20} color={theme.colors.danger} />
          </Pressable>
          <Animated.View style={[styles.recDot, dotStyle]} />
          <AppText variant="body" style={{ color: theme.colors.textPrimary }}>{fmtClock(elapsed)}</AppText>
          <AppText variant="bodySm" color="secondary" style={{ marginLeft: 10, flex: 1 }}>{t('chat.recording')}</AppText>
        </View>
      ) : (
        <View style={[styles.inputWrap, { backgroundColor: theme.colors.inputBackground, borderColor: theme.colors.inputBorder }]}>
          <TextInput
            value={text}
            onChangeText={handleChange}
            onBlur={stopTyping}
            placeholder={pendingMedia ? t('chat.addCaption') : t('chat.inputPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            style={[styles.input, { color: theme.colors.textPrimary }]}
            multiline
            onSubmitEditing={submit}
            returnKeyType="send"
            blurOnSubmit={false}
          />
          {/* Inline attach (full grid) + camera (quick photo), WhatsApp-style.
              Hidden while editing (you can only change an existing message's text). */}
          {(onSendMedia || onSendFile || onSendLocation) && !isEditing && !pendingMedia ? (
            <Pressable onPress={() => setAttachOpen(true)} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('chat.attach')} style={styles.inlineBtn}>
              <Feather name="paperclip" size={21} color={theme.colors.textSecondary} />
            </Pressable>
          ) : null}
          {onSendMedia && !isEditing && !pendingMedia ? (
            <Pressable onPress={() => void stageMedia('photo')} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('chat.camera')} style={styles.inlineBtn}>
              <Feather name="camera" size={21} color={theme.colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      )}

      {/* Trailing action: send (typing / recording) or mic (idle, empty). */}
      {canSend || recording ? (
        <Pressable
          onPress={recording ? sendRecording : submit}
          accessibilityRole="button"
          accessibilityLabel={t('chat.send')}
          style={[styles.sendBtn, { backgroundColor: theme.colors.primary }]}
        >
          <Feather name="send" size={18} color={theme.colors.textOnPrimary} />
        </Pressable>
      ) : onSendVoice && !isEditing ? (
        <Pressable
          onPress={startRecording}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('chat.recordVoice')}
          style={[styles.sendBtn, { backgroundColor: theme.colors.primary }]}
        >
          <Feather name="mic" size={19} color={theme.colors.textOnPrimary} />
        </Pressable>
      ) : (
        <Pressable
          disabled
          accessibilityRole="button"
          accessibilityLabel={t('chat.sendMessage')}
          style={[styles.sendBtn, { backgroundColor: theme.colors.disabled }]}
        >
          <Feather name="send" size={18} color={theme.colors.disabledText} />
        </Pressable>
      )}
      </View>

      {attachOpen ? (
        <BottomSheet onClose={() => setAttachOpen(false)}>
          <AppText variant="h4" style={styles.attachTitle}>{t('chat.attach')}</AppText>
          <View style={styles.attachGrid}>
            {onSendMedia ? (
              <AttachTile icon="camera" color={TILE.camera} label={t('chat.camera')}
                onPress={() => { setAttachOpen(false); void stageMedia('camera'); }} />
            ) : null}
            {onSendMedia ? (
              <AttachTile icon="image" color={TILE.gallery} label={t('chat.gallery')}
                onPress={() => { setAttachOpen(false); void stageMedia('library'); }} />
            ) : null}
            {onSendFile ? (
              <AttachTile icon="music" color={TILE.audio} label={t('chat.audio')}
                onPress={() => { setAttachOpen(false); void handleAudio(); }} />
            ) : null}
            {onSendFile ? (
              <AttachTile icon="file-text" color={TILE.document} label={t('chat.document')}
                onPress={() => { setAttachOpen(false); void handleDocument(); }} />
            ) : null}
            {onSendLocation ? (
              <AttachTile icon="map-pin" color={TILE.location} label={t('chat.location')}
                onPress={() => { setAttachOpen(false); setLocationOpen(true); }} />
            ) : null}
          </View>
        </BottomSheet>
      ) : null}

      {onSendLocation ? (
        <LocationPickerSheet
          visible={locationOpen}
          onClose={() => setLocationOpen(false)}
          onConfirm={(loc) => onSendLocation(loc.latitude, loc.longitude)}
        />
      ) : null}
    </View>
  );
};

// Attachment tile colours: each option gets its own coloured round icon, in the
// familiar messaging-app layout.
const TILE = {
  camera: '#EC407A',
  gallery: '#C44CE6',
  audio: '#ED6C30',
  document: '#5566D6',
  location: '#16B364',
} as const;

/** One tile in the attachment grid: a coloured round icon with a label below. */
const AttachTile: React.FC<{
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  color: string;
  onPress: () => void;
}> = ({ icon, label, color, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={({ pressed }) => [styles.attachTile, pressed ? { opacity: 0.6 } : null]}
  >
    <View style={[styles.attachTileIcon, { backgroundColor: color }]}>
      <Feather name={icon} size={24} color="#fff" />
    </View>
    <AppText variant="caption" color="secondary" numberOfLines={1} style={{ marginTop: 6 }}>{label}</AppText>
  </Pressable>
);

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
  pendingThumb: { width: 38, height: 38, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.06)' },
  pendingVideo: { backgroundColor: '#0D1B2A', alignItems: 'center', justifyContent: 'center' },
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
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 22,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 5,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 15,
    maxHeight: 120,
    paddingTop: 6,
    paddingBottom: 6,
  },
  inlineBtn: {
    paddingHorizontal: 6,
    paddingBottom: 6,
  },
  attachTitle: { marginBottom: 12, paddingHorizontal: 4 },
  attachGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 4,
    paddingBottom: 8,
  },
  attachTile: {
    width: '25%',
    alignItems: 'center',
    marginBottom: 16,
  },
  attachTileIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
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
