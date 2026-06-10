import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { format, isSameDay, isToday, isYesterday } from 'date-fns';

import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useDialog } from '@/components/feedback/DialogProvider';
import type { PickedFile } from '@/features/chat/createChatHooks';
import type { ChatMessage, ChatSender, ReportReason } from '@/types';
import { useRealtimeStore } from '@/lib/realtime/realtimeStore';
import { useChatWallpaper } from '@/store/chatWallpaperStore';
import { emitTyping } from '@/lib/realtime/socketRegistry';
import { MediaGalleryViewerModal } from '@/components/media/MediaGalleryViewerModal';
import { Avatar } from './Avatar';
import { MessageBubble } from './MessageBubble';
import { AlbumBubble } from './AlbumBubble';
import { ChatBackground } from './ChatBackground';
import { WallpaperPickerSheet } from './WallpaperPickerSheet';
import { ChatComposer } from './ChatComposer';
import { ChatModerationMenu } from './ChatModerationMenu';

/** A rendered row is either one message or an album of photos sent together. */
type ChatRow =
  | { type: 'single'; key: string; message: ChatMessage }
  | { type: 'album'; key: string; messages: ChatMessage[] };

const ALBUM_GAP_MS = 5 * 60 * 1000;

/** Can this message be grouped into a photo album (a settled, plain image)? */
function groupable(m: ChatMessage): boolean {
  return (
    m.mediaType === 'image' &&
    !!m.mediaUrl &&
    m.body.trim().length === 0 &&
    !m.uploadState &&
    !m.replyTo &&
    !m.id.startsWith('optimistic-') &&
    !m.id.startsWith('uploading-')
  );
}

/** Merge consecutive same-sender photos (sent close together) into albums. */
function buildRows(messages: ChatMessage[]): ChatRow[] {
  const rows: ChatRow[] = [];
  let i = 0;
  while (i < messages.length) {
    const m = messages[i];
    if (groupable(m)) {
      const group = [m];
      let j = i + 1;
      while (
        j < messages.length &&
        groupable(messages[j]) &&
        messages[j].senderType === m.senderType &&
        new Date(messages[j].createdAt).getTime() - new Date(messages[j - 1].createdAt).getTime() < ALBUM_GAP_MS
      ) {
        group.push(messages[j]);
        j++;
      }
      if (group.length >= 2) {
        rows.push({ type: 'album', key: `album-${group[0].id}`, messages: group });
        i = j;
        continue;
      }
    }
    rows.push({ type: 'single', key: m.id, message: m });
    i++;
  }
  return rows;
}

const rowDate = (row: ChatRow): string =>
  row.type === 'single' ? row.message.createdAt : row.messages[0].createdAt;

/** "Today" / "Yesterday" / "June 4, 2026" label for a day separator. */
function dayLabel(iso: string, t: TFunction): string {
  const d = new Date(iso);
  if (isToday(d)) return t('common.today');
  if (isYesterday(d)) return t('common.yesterday');
  return format(d, 'MMMM d, yyyy');
}

const DaySeparator: React.FC<{ label: string }> = ({ label }) => {
  const theme = useTheme();
  return (
    <View style={styles.daySeparator}>
      <View style={[styles.dayPill, { backgroundColor: theme.colors.surface }]}>
        <AppText variant="caption" color="secondary">{label}</AppText>
      </View>
    </View>
  );
};

interface ChatThreadViewProps {
  title: string;
  subtitle?: string;
  avatarName: string;
  avatarUri?: string | null;
  conversationId: string;
  /** Whether the other party is currently online (presence dot). */
  online?: boolean;
  messages: ChatMessage[];
  /** Which side the current viewer is - controls bubble alignment. */
  meSide: ChatSender;
  isLoading: boolean;
  isSending: boolean;
  onSend: (body: string, replyTo?: ChatMessage | null) => void;
  /** Optimistically send a picked photo/video (fire-and-forget; progress shows on the bubble). */
  onSendMedia?: (localUri: string, mediaType: 'image' | 'video' | 'audio', replyTo?: ChatMessage | null) => void;
  /** Optimistically send a picked document/file. */
  onSendFile?: (file: PickedFile, replyTo?: ChatMessage | null) => void;
  /** Retry a failed media upload bubble. */
  onRetryMedia?: (message: ChatMessage) => void;
  onBack: () => void;
  // Moderation
  blocked?: boolean;
  blockedByMe?: boolean;
  onReport?: (reason: ReportReason) => void;
  onBlock?: () => void;
  onUnblock?: () => void;
}

export const ChatThreadView: React.FC<ChatThreadViewProps> = ({
  title,
  subtitle,
  avatarName,
  avatarUri,
  conversationId,
  online = false,
  messages,
  meSide,
  isLoading,
  isSending,
  onSend,
  onSendMedia,
  onSendFile,
  onRetryMedia,
  onBack,
  blocked = false,
  blockedByMe = false,
  onReport,
  onBlock,
  onUnblock,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const setCustomWallpaper = useChatWallpaper((s) => s.setCustom);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const role: 'user' | 'business' = meSide === 'business' ? 'business' : 'user';
  const otherTyping = useRealtimeStore((s) => !!s.typing[conversationId]);

  // Pick a custom photo as the chat wallpaper (from the picker sheet).
  const pickWallpaperPhoto = async () => {
    setWallpaperOpen(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      await dialog.alert({ title: t('chat.photoAccessTitle'), message: t('chat.photoAccessWallpaper'), tone: 'danger' });
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled && res.assets[0]) setCustomWallpaper(res.assets[0].uri);
  };

  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // While jumping to a quoted message, suppress the keep-pinned-to-bottom scroll
  // so the view doesn't snap back down.
  const suppressEndScroll = useRef(false);
  // Only auto-scroll to the newest message when the user is already near the
  // bottom, so picking a reply (which grows the composer) or scrolling up to read
  // history doesn't yank the view down.
  const atBottomRef = useRef(true);
  // Until the user manually scrolls, every layout/content change snaps to the
  // very bottom, so opening a conversation always lands at the newest message
  // (even as images measure and the list window fills in).
  const userScrolledRef = useRef(false);

  // The list's own scroll gesture, handed to each bubble's swipe-to-reply pan so
  // a vertical drag scrolls the list instead of being eaten by the pan.
  const scrollGesture = useRef(Gesture.Native()).current;

  // Group consecutive photos into albums for rendering.
  const rows = useMemo(() => buildRows(messages), [messages]);
  const listRef = useRef<FlatList<ChatRow>>(null);

  // All photos in the thread, so tapping any opens a gallery you can swipe across.
  const photos = useMemo(
    () =>
      messages
        .filter((m) => m.mediaType === 'image' && !!m.mediaUrl && !m.uploadState)
        .map((m) => ({ id: m.id, url: m.mediaUrl as string })),
    [messages],
  );
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
  const openImage = (messageId: string) => {
    const idx = photos.findIndex((p) => p.id === messageId);
    if (idx >= 0) setGalleryIndex(idx);
  };

  const scrollToEnd = () => {
    if (suppressEndScroll.current) return;
    // Before the first manual scroll, always pin to the bottom (instant); after
    // that, only when the user is already near the bottom.
    const initial = !userScrolledRef.current;
    if (!initial && !atBottomRef.current) return;
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: !initial }));
  };

  // Scroll to a quoted message and flash it.
  const jumpToMessage = (id: string) => {
    const index = rows.findIndex((r) =>
      r.type === 'single' ? r.message.id === id : r.messages.some((m) => m.id === id),
    );
    if (index < 0) return;
    suppressEndScroll.current = true;
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    setHighlightId(id);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => {
      setHighlightId(null);
      suppressEndScroll.current = false;
    }, 1800);
  };

  // Send helpers that fold in the active reply target, then clear it.
  const sendText = (body: string) => {
    onSend(body, replyTo);
    setReplyTo(null);
  };
  const sendMedia = (localUri: string, mediaType: 'image' | 'video' | 'audio') => {
    onSendMedia?.(localUri, mediaType, replyTo);
    setReplyTo(null);
  };
  const sendFile = (file: PickedFile) => {
    onSendFile?.(file, replyTo);
    setReplyTo(null);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
        <Pressable onPress={onBack} hitSlop={8} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('chat.goBack')}>
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </Pressable>
        <View>
          <Avatar name={avatarName} uri={avatarUri} size={40} />
          {online ? (
            <View
              style={[
                styles.presenceDot,
                { backgroundColor: theme.colors.success, borderColor: theme.colors.background },
              ]}
            />
          ) : null}
        </View>
        <View style={styles.headerText}>
          <AppText variant="h4" numberOfLines={1}>{title}</AppText>
          {otherTyping ? (
            <AppText variant="caption" numberOfLines={1} style={{ color: theme.colors.primary }}>
              {t('chat.typing')}
            </AppText>
          ) : subtitle ? (
            <AppText variant="caption" color="secondary" numberOfLines={1}>{subtitle}</AppText>
          ) : online ? (
            <AppText variant="caption" numberOfLines={1} style={{ color: theme.colors.success }}>
              {t('chat.online')}
            </AppText>
          ) : null}
        </View>
        <Pressable onPress={() => setWallpaperOpen(true)} hitSlop={8} style={styles.wallpaperBtn} accessibilityRole="button" accessibilityLabel={t('chat.changeWallpaper')}>
          <Feather name="image" size={20} color={theme.colors.textSecondary} />
        </Pressable>
        {onReport && onBlock && onUnblock ? (
          <ChatModerationMenu
            blockedByMe={blockedByMe}
            onReport={onReport}
            onBlock={onBlock}
            onUnblock={onUnblock}
          />
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ChatBackground />
        {isLoading && messages.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.colors.primary} />
          </View>
        ) : messages.length === 0 ? (
          <View style={[styles.flex, styles.center]}>
            <EmptyState
              icon={<Feather name="message-circle" size={28} color={theme.colors.primary} />}
              title={t('chat.noMessages')}
              description={t('chat.noMessagesDesc')}
            />
          </View>
        ) : (
          <GestureDetector gesture={scrollGesture}>
            <FlatList
              ref={listRef}
              data={rows}
              keyExtractor={(r) => r.key}
              renderItem={({ item, index }) => {
                const prev = index > 0 ? rows[index - 1] : undefined;
                const showDay =
                  !prev || !isSameDay(new Date(rowDate(prev)), new Date(rowDate(item)));
                return (
                  <>
                    {showDay ? <DaySeparator label={dayLabel(rowDate(item), t)} /> : null}
                    {item.type === 'album' ? (
                      <AlbumBubble
                        messages={item.messages}
                        isMine={item.messages[0].senderType === meSide}
                        highlighted={!!highlightId && item.messages.some((m) => m.id === highlightId)}
                        onOpenImage={openImage}
                      />
                    ) : (
                      <MessageBubble
                        message={item.message}
                        isMine={item.message.senderType === meSide}
                        meSide={meSide}
                        peerName={title}
                        scrollGesture={scrollGesture}
                        onRetry={onRetryMedia}
                        onOpenImage={openImage}
                        onReply={blocked ? undefined : setReplyTo}
                        onJumpTo={jumpToMessage}
                        highlighted={item.message.id === highlightId}
                      />
                    )}
                  </>
                );
              }}
              contentContainerStyle={styles.listContent}
              onScrollBeginDrag={() => { userScrolledRef.current = true; }}
              onScroll={(e) => {
                const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
                atBottomRef.current =
                  contentOffset.y + layoutMeasurement.height >= contentSize.height - 90;
              }}
              scrollEventThrottle={64}
              onContentSizeChange={scrollToEnd}
              onLayout={scrollToEnd}
              onScrollToIndexFailed={({ index }) => {
                // Items not yet measured: nudge then retry.
                setTimeout(() => listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 }), 250);
              }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            />
          </GestureDetector>
        )}

        {blocked ? (
          <View style={[styles.blockedBanner, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.divider, paddingBottom: insets.bottom + 16 }]}>
            <AppText variant="bodySm" color="secondary" align="center">
              {blockedByMe
                ? t('chat.blockedByYou')
                : t('chat.conversationUnavailable')}
            </AppText>
            {blockedByMe && onUnblock ? (
              <Pressable onPress={onUnblock} hitSlop={8} accessibilityRole="button">
                <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '600', marginTop: 4 }}>
                  {t('chat.unblock')}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <ChatComposer
            onSend={sendText}
            onSendMedia={onSendMedia ? sendMedia : undefined}
            onSendFile={onSendFile ? sendFile : undefined}
            onSendVoice={onSendMedia ? (uri) => sendMedia(uri, 'audio') : undefined}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            peerName={title}
            meSide={meSide}
            disabled={isSending}
            onTyping={(t) => emitTyping(role, conversationId, t)}
          />
        )}
      </KeyboardAvoidingView>

      {galleryIndex !== null ? (
        <MediaGalleryViewerModal
          images={photos.map((p) => p.url)}
          initialIndex={galleryIndex}
          onClose={() => setGalleryIndex(null)}
        />
      ) : null}

      {wallpaperOpen ? (
        <WallpaperPickerSheet onClose={() => setWallpaperOpen(false)} onPickPhoto={pickWallpaperPhoto} />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  blockedBanner: {
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 2 },
  wallpaperBtn: { padding: 4 },
  headerText: { flex: 1 },
  presenceDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
  listContent: { paddingTop: 16, paddingBottom: 8 },
  daySeparator: { alignItems: 'center', marginVertical: 10 },
  dayPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
});

