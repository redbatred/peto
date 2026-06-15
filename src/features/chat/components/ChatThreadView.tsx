import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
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
import { MessageActionsSheet } from './MessageActionsSheet';
import { ForwardSheet, type ForwardTarget } from './ForwardSheet';
import { StarredMessagesSheet } from './StarredMessagesSheet';
import type { DeleteScope } from '@/features/chat/createChatHooks';

/** Copy text to the clipboard (guarded: the native module ships in a fresh build). */
async function copyText(text: string): Promise<boolean> {
  try {
    const Clipboard = require('expo-clipboard');
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}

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
  /** Optimistically send a picked photo/video, with an optional caption. */
  onSendMedia?: (localUri: string, mediaType: 'image' | 'video' | 'audio', replyTo?: ChatMessage | null, caption?: string) => void;
  /** Optimistically send a picked document/file. */
  onSendFile?: (file: PickedFile, replyTo?: ChatMessage | null) => void;
  /** Share a static location (picked on the in-app map). */
  onSendLocation?: (latitude: number, longitude: number, replyTo?: ChatMessage | null) => void;
  /** Retry a failed media upload bubble. */
  onRetryMedia?: (message: ChatMessage) => void;
  onBack: () => void;
  // Moderation
  blocked?: boolean;
  blockedByMe?: boolean;
  onReport?: (reason: ReportReason) => void;
  onBlock?: () => void;
  onUnblock?: () => void;
  // WhatsApp-parity actions (wired from the side-specific hooks).
  actions?: {
    react: (messageId: string, emoji: string) => void;
    edit: (messageId: string, body: string) => void;
    remove: (messageId: string, scope: DeleteScope) => void;
    star: (messageId: string, starred: boolean) => void;
    forward: (messageId: string, targetConversationId: string) => void;
  };
  /** Load the next older page (infinite scroll up). */
  onLoadOlder?: () => void;
  /** Whether older messages remain. */
  hasMore?: boolean;
  /** Conversations this message can be forwarded into. */
  forwardTargets?: ForwardTarget[];
  /** Search the thread server-side. */
  onSearch?: (q: string) => Promise<ChatMessage[]>;
  /** Load this side's starred messages (enables the "Starred messages" view). */
  onLoadStarred?: () => Promise<ChatMessage[]>;
  /** First unread incoming message id on open (renders the "unread" divider). */
  firstUnreadId?: string | null;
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
  onSendLocation,
  onRetryMedia,
  onBack,
  blocked = false,
  blockedByMe = false,
  onReport,
  onBlock,
  onUnblock,
  actions,
  onLoadOlder,
  hasMore = false,
  forwardTargets = [],
  onSearch,
  onLoadStarred,
  firstUnreadId,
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
  const [actionMsg, setActionMsg] = useState<ChatMessage | null>(null);
  const [forwardMsg, setForwardMsg] = useState<ChatMessage | null>(null);
  const [editMsg, setEditMsg] = useState<ChatMessage | null>(null);
  const [showJump, setShowJump] = useState(false);
  const loadingOlder = useRef(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  // Floating "sticky" date pill (WhatsApp-style): the day of the topmost visible row.
  const [stickyIso, setStickyIso] = useState<string | null>(null);
  // Forces the next content/layout change to snap to the bottom (e.g. after I send).
  const forceScrollRef = useRef(false);

  // Snapshot the unread boundary once (server returns null after marking read).
  const [unreadAnchor, setUnreadAnchor] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (unreadAnchor === undefined && firstUnreadId !== undefined) setUnreadAnchor(firstUnreadId);
  }, [firstUnreadId, unreadAnchor]);

  // In-thread search (client-side over loaded messages).
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const matchIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [] as string[];
    return messages.filter((m) => !m.deleted && m.body.toLowerCase().includes(q)).map((m) => m.id);
  }, [messages, searchQuery]);
  const [matchIdx, setMatchIdx] = useState(0);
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

  // Track the topmost visible row's day for the floating sticky-date pill.
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { item: ChatRow }[] }) => {
    const first = viewableItems?.[0]?.item;
    if (first) setStickyIso(rowDate(first));
  }).current;
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 10 }).current;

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
    // that, only when forced (I just sent) or already near the bottom.
    const initial = !userScrolledRef.current;
    const force = forceScrollRef.current;
    if (!force && !initial && !atBottomRef.current) return;
    forceScrollRef.current = false;
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: !initial }));
  };

  // After I send, always jump to the newest message and dismiss the unread divider.
  const pinAfterSend = () => {
    forceScrollRef.current = true;
    atBottomRef.current = true;
    if (unreadAnchor) setUnreadAnchor(null);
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

  // ── Long-press actions ──────────────────────────────────────────────────────
  const handleCopy = (m: ChatMessage) => { void copyText(m.body); };

  const handleDelete = async (m: ChatMessage) => {
    const mine = m.senderType === meSide;
    if (mine && !m.deleted) {
      const choice = await dialog.choose({
        title: t('chat.deleteTitle'),
        options: [
          { label: t('chat.deleteForEveryone'), value: 'everyone' },
          { label: t('chat.deleteForMe'), value: 'me' },
        ],
      });
      if (choice === 'everyone' || choice === 'me') actions?.remove(m.id, choice);
    } else if (
      await dialog.confirm({ title: t('chat.deleteTitle'), message: t('chat.deleteForMeDesc'), confirmLabel: t('chat.delete'), tone: 'danger' })
    ) {
      actions?.remove(m.id, 'me');
    }
  };

  const submitEdit = (body: string) => {
    if (editMsg) actions?.edit(editMsg.id, body);
    setEditMsg(null);
  };

  // Step through search matches (oldest..newest), jumping + flashing each.
  const gotoMatch = (idx: number) => {
    if (matchIds.length === 0) return;
    const i = ((idx % matchIds.length) + matchIds.length) % matchIds.length;
    setMatchIdx(i);
    jumpToMessage(matchIds[i]);
  };
  const closeSearch = () => { setSearchOpen(false); setSearchQuery(''); setMatchIdx(0); };

  // ── Starred messages view ───────────────────────────────────────────────────
  const [starredOpen, setStarredOpen] = useState(false);
  const [starredMsgs, setStarredMsgs] = useState<ChatMessage[]>([]);
  const [starredLoading, setStarredLoading] = useState(false);
  const openStarred = async () => {
    if (!onLoadStarred) return;
    setStarredOpen(true);
    setStarredLoading(true);
    try { setStarredMsgs(await onLoadStarred()); }
    catch { setStarredMsgs([]); }
    finally { setStarredLoading(false); }
  };

  // ── Pagination (infinite scroll up) ─────────────────────────────────────────
  const loadOlder = async () => {
    if (!hasMore || !onLoadOlder || loadingOlder.current) return;
    loadingOlder.current = true;
    try { await onLoadOlder(); } finally { loadingOlder.current = false; }
  };

  // Send helpers that fold in the active reply target, then clear it. Each one
  // pins the view to the newest message (so sending while scrolled up jumps down).
  const sendText = (body: string) => {
    pinAfterSend();
    onSend(body, replyTo);
    setReplyTo(null);
  };
  const sendMedia = (localUri: string, mediaType: 'image' | 'video' | 'audio', caption?: string) => {
    pinAfterSend();
    onSendMedia?.(localUri, mediaType, replyTo, caption);
    setReplyTo(null);
  };
  const sendFile = (file: PickedFile) => {
    pinAfterSend();
    onSendFile?.(file, replyTo);
    setReplyTo(null);
  };
  const sendLocation = (latitude: number, longitude: number) => {
    pinAfterSend();
    onSendLocation?.(latitude, longitude, replyTo);
    setReplyTo(null);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]} edges={['top']}>
      {/* Header (or in-thread search bar) */}
      {searchOpen ? (
        <View style={[styles.header, { borderBottomColor: theme.colors.divider }]}>
          <Pressable onPress={closeSearch} hitSlop={8} style={styles.backBtn} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
          </Pressable>
          <TextInput
            value={searchQuery}
            onChangeText={(v) => { setSearchQuery(v); setMatchIdx(0); }}
            placeholder={t('chat.searchPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            autoFocus
            style={[styles.searchInput, { color: theme.colors.textPrimary }]}
          />
          {searchQuery.trim() ? (
            <AppText variant="caption" color="secondary" style={{ minWidth: 38, textAlign: 'right' }}>
              {matchIds.length ? `${matchIdx + 1}/${matchIds.length}` : '0/0'}
            </AppText>
          ) : null}
          <Pressable onPress={() => gotoMatch(matchIdx - 1)} disabled={!matchIds.length} hitSlop={6} style={styles.wallpaperBtn} accessibilityRole="button" accessibilityLabel={t('chat.searchPrev')}>
            <Feather name="chevron-up" size={20} color={matchIds.length ? theme.colors.textSecondary : theme.colors.textTertiary} />
          </Pressable>
          <Pressable onPress={() => gotoMatch(matchIdx + 1)} disabled={!matchIds.length} hitSlop={6} style={styles.wallpaperBtn} accessibilityRole="button" accessibilityLabel={t('chat.searchNext')}>
            <Feather name="chevron-down" size={20} color={matchIds.length ? theme.colors.textSecondary : theme.colors.textTertiary} />
          </Pressable>
        </View>
      ) : (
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
          <Pressable onPress={() => setSearchOpen(true)} hitSlop={8} style={styles.wallpaperBtn} accessibilityRole="button" accessibilityLabel={t('chat.searchInChat')}>
            <Feather name="search" size={20} color={theme.colors.textSecondary} />
          </Pressable>
          <Pressable onPress={() => setWallpaperOpen(true)} hitSlop={8} style={styles.wallpaperBtn} accessibilityRole="button" accessibilityLabel={t('chat.changeWallpaper')}>
            <Feather name="image" size={20} color={theme.colors.textSecondary} />
          </Pressable>
          {onReport && onBlock && onUnblock ? (
            <ChatModerationMenu
              blockedByMe={blockedByMe}
              onReport={onReport}
              onBlock={onBlock}
              onUnblock={onUnblock}
              onStarred={onLoadStarred ? openStarred : undefined}
            />
          ) : null}
        </View>
      )}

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
                const showUnread =
                  !!unreadAnchor &&
                  (item.type === 'single'
                    ? item.message.id === unreadAnchor
                    : item.messages.some((m) => m.id === unreadAnchor));
                return (
                  <>
                    {showDay ? <DaySeparator label={dayLabel(rowDate(item), t)} /> : null}
                    {showUnread ? (
                      <View style={[styles.unreadDivider, { backgroundColor: theme.colors.primarySoft }]}>
                        <AppText variant="caption" style={{ color: theme.colors.primary, fontWeight: '700' }}>
                          {t('chat.unreadMessages')}
                        </AppText>
                      </View>
                    ) : null}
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
                        onLongPress={actions && !blocked ? setActionMsg : undefined}
                        highlighted={item.message.id === highlightId}
                      />
                    )}
                  </>
                );
              }}
              contentContainerStyle={styles.listContent}
              // Prepending older pages must not jump the viewport.
              maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
              onStartReached={loadOlder}
              onStartReachedThreshold={0.3}
              ListHeaderComponent={hasMore ? <ActivityIndicator color={theme.colors.primary} style={styles.olderSpinner} /> : null}
              onScrollBeginDrag={() => { userScrolledRef.current = true; }}
              onScroll={(e) => {
                const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
                const fromBottom = contentSize.height - (contentOffset.y + layoutMeasurement.height);
                atBottomRef.current = fromBottom <= 90;
                setShowJump(fromBottom > 220);
                // Once the reader has scrolled back to the newest message, they've
                // caught up: dismiss the unread divider.
                if (fromBottom <= 90 && userScrolledRef.current && unreadAnchor) setUnreadAnchor(null);
              }}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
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

        {/* Floating sticky date pill (the day of the topmost visible message). */}
        {stickyIso && messages.length > 0 && !isLoading ? (
          <View style={styles.stickyDate} pointerEvents="none">
            <View style={[styles.dayPill, styles.stickyPill, { backgroundColor: theme.colors.surface }]}>
              <AppText variant="caption" color="secondary">{dayLabel(stickyIso, t)}</AppText>
            </View>
          </View>
        ) : null}

        {/* Jump-to-latest FAB (shown when scrolled up). */}
        {showJump && messages.length > 0 ? (
          <Pressable
            onPress={() => { atBottomRef.current = true; listRef.current?.scrollToEnd({ animated: true }); }}
            accessibilityRole="button"
            accessibilityLabel={t('chat.jumpToLatest')}
            style={[styles.jumpFab, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
          >
            <Feather name="chevron-down" size={22} color={theme.colors.primary} />
          </Pressable>
        ) : null}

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
            onSendLocation={onSendLocation ? sendLocation : undefined}
            onSendVoice={onSendMedia ? (uri) => sendMedia(uri, 'audio') : undefined}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            conversationId={conversationId}
            editing={editMsg ? { body: editMsg.body } : null}
            onSubmitEdit={submitEdit}
            onCancelEdit={() => setEditMsg(null)}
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

      {/* Long-press actions */}
      {actionMsg && actions ? (
        <MessageActionsSheet
          message={actionMsg}
          isMine={actionMsg.senderType === meSide}
          meSide={meSide}
          onClose={() => setActionMsg(null)}
          onReact={(emoji) => actions.react(actionMsg.id, emoji)}
          onReply={() => setReplyTo(actionMsg)}
          onCopy={() => handleCopy(actionMsg)}
          onStar={(starred) => actions.star(actionMsg.id, starred)}
          onForward={() => setForwardMsg(actionMsg)}
          onEdit={() => setEditMsg(actionMsg)}
          onDelete={() => handleDelete(actionMsg)}
        />
      ) : null}

      {/* Forward picker */}
      {forwardMsg && actions ? (
        <ForwardSheet
          targets={forwardTargets}
          onClose={() => setForwardMsg(null)}
          onPick={(targetId) => actions.forward(forwardMsg.id, targetId)}
        />
      ) : null}

      {/* Starred messages */}
      {starredOpen ? (
        <StarredMessagesSheet
          messages={starredMsgs}
          loading={starredLoading}
          meSide={meSide}
          peerName={title}
          onJump={jumpToMessage}
          onUnstar={(id) => actions?.star(id, false)}
          onClose={() => setStarredOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  olderSpinner: { paddingVertical: 12 },
  jumpFab: {
    position: 'absolute',
    right: 14,
    bottom: 78, // sits above the composer
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  stickyDate: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  stickyPill: {
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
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
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 4 },
  unreadDivider: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999, marginVertical: 6 },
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

