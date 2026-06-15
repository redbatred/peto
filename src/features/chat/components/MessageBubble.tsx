import React, { useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { VideoPlayerModal } from '@/components/media/VideoPlayerModal';
import { VideoThumb } from '@/components/media/VideoThumb';
import { VoiceMessage } from './VoiceMessage';
import { FileMessage } from './FileMessage';
import { SwipeToReply } from './SwipeToReply';
import { LocationPreviewMap } from '@/lib/maps/LocationPreviewMap';
import type { GestureType } from 'react-native-gesture-handler';
import type { ChatMessage, ChatSender } from '@/types';

interface MessageBubbleProps {
  message: ChatMessage;
  isMine: boolean;
  /** The viewer's own side, used to label quoted replies ("You" vs the peer). */
  meSide: ChatSender;
  /** Display name of the other party (for quoted-reply author labels). */
  peerName?: string;
  /** The chat list's native scroll gesture (so swipe-to-reply yields to scrolling). */
  scrollGesture?: GestureType;
  /** Retry a failed media upload (only set for the current viewer's own bubbles). */
  onRetry?: (message: ChatMessage) => void;
  /** Open a photo in the shared conversation gallery (swipe across all photos). */
  onOpenImage?: (messageId: string) => void;
  /** Swipe-to-reply: quote this message. */
  onReply?: (message: ChatMessage) => void;
  /** Tap a quoted reply to jump to the original message. */
  onJumpTo?: (messageId: string) => void;
  /** Long-press a message to open the actions sheet (copy/react/forward/delete…). */
  onLongPress?: (message: ChatMessage) => void;
  /** Briefly highlighted because it was jumped to. */
  highlighted?: boolean;
}

const MEDIA_W = 230;
const READ_TICK = '#4FC3F7'; // bright blue "seen" ticks, like WhatsApp
const HIGHLIGHT = '#F59E0B'; // amber flash when jumped-to (shows on both bubble colors)

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isMine,
  meSide,
  peerName,
  scrollGesture,
  onRetry,
  onOpenImage,
  onReply,
  onJumpTo,
  onLongPress,
  highlighted,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const deleted = !!message.deleted;

  // Very long messages collapse with a "Read more" toggle (WhatsApp-style).
  const LONG_TEXT = 600;
  const isLongText = message.body.length > LONG_TEXT;

  // Subtle press-in scale so a long-press on the whole bubble feels responsive.
  const pressScale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressScale.value }] }));

  const time = (() => {
    try { return format(new Date(message.createdAt), 'HH:mm'); }
    catch { return ''; }
  })();

  const metaColor = isMine ? 'rgba(255,255,255,0.7)' : theme.colors.textTertiary;
  const isAudio = message.mediaType === 'audio';
  const isFile = message.mediaType === 'file';
  const isLocation = message.mediaType === 'location' && message.latitude != null && message.longitude != null;
  // "Visual" media (image/video) gets the edge-to-edge media bubble; audio and
  // files sit in a normal padded bubble.
  const hasMedia = !!message.mediaUrl && !isAudio && !isFile;
  const hasBody = message.body.trim().length > 0;

  const uploading = message.uploadState === 'uploading';
  const failed = message.uploadState === 'failed';
  const pending = uploading || message.id.startsWith('optimistic-') || message.id.startsWith('uploading-');
  const pct = Math.round((message.uploadProgress ?? 0) * 100);

  // ── Read-receipt ticks (only on my own messages) ──────────────────────────
  const renderTicks = () => {
    if (!isMine) return null;
    const tickIdle = 'rgba(255,255,255,0.9)';
    if (failed) return <Ionicons name="alert-circle" size={16} color="#FFD9D9" style={styles.check} />;
    if (pending) return <Ionicons name="time-outline" size={15} color="rgba(255,255,255,0.7)" style={styles.check} />;
    const read = !!message.readAt;
    const delivered = read || !!message.deliveredAt;
    return (
      <Ionicons
        name={delivered ? 'checkmark-done' : 'checkmark'}
        size={18}
        color={read ? READ_TICK : tickIdle}
        style={styles.check}
      />
    );
  };

  // ── Quoted reply preview ──────────────────────────────────────────────────
  const renderQuote = () => {
    const reply = message.replyTo;
    if (!reply) return null;
    const accent = isMine ? '#FFFFFF' : theme.colors.primary;
    const author = reply.senderType === meSide ? t('chat.you') : (peerName ?? t('chat.them'));
    const subColor = isMine ? 'rgba(255,255,255,0.85)' : theme.colors.textSecondary;
    const hasText = reply.body.trim().length > 0;
    const snippet = hasText
      ? reply.body.trim()
      : reply.mediaType === 'video'
        ? t('chat.video')
        : reply.mediaType === 'image'
          ? t('chat.photo')
          : reply.mediaType === 'location'
            ? t('chat.location')
            : t('chat.message');
    const thumbUri =
      reply.mediaType === 'image'
        ? reply.mediaUrl ?? null
        : reply.mediaType === 'video' && reply.mediaUrl
          ? `${reply.mediaUrl}.jpg`
          : null;
    return (
      <Pressable
        onPress={() => onJumpTo?.(reply.id)}
        style={[
          styles.quote,
          { backgroundColor: isMine ? 'rgba(255,255,255,0.18)' : theme.colors.surface },
          thumbUri ? styles.quoteWithThumb : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('chat.goToQuoted')}
      >
        <View style={[styles.quoteBar, { backgroundColor: accent }]} />
        <View style={styles.quoteBody}>
          <AppText variant="caption" numberOfLines={1} style={{ color: accent, fontWeight: '700' }}>
            {author}
          </AppText>
          <View style={styles.quoteSnippet}>
            {reply.mediaType && !hasText ? (
              <Feather
                name={reply.mediaType === 'video' ? 'video' : reply.mediaType === 'location' ? 'map-pin' : 'image'}
                size={12}
                color={subColor}
                style={{ marginRight: 4 }}
              />
            ) : null}
            <AppText variant="caption" numberOfLines={1} style={{ color: subColor, flexShrink: 1 }}>
              {snippet}
            </AppText>
          </View>
        </View>
        {thumbUri ? <Image source={{ uri: thumbUri }} style={styles.quoteThumb} resizeMode="cover" /> : null}
      </Pressable>
    );
  };

  // ── Media (image / video) with upload + retry overlays ────────────────────
  const overlayNode = uploading ? (
    <View style={styles.overlayCenter}>
      <ActivityIndicator color="#fff" />
      <AppText variant="caption" style={styles.overlayText}>{pct}%</AppText>
    </View>
  ) : failed ? (
    <View style={styles.overlayCenter}>
      <Feather name="rotate-ccw" size={22} color="#fff" />
      <AppText variant="caption" style={styles.overlayText}>{t('chat.tapToRetry')}</AppText>
    </View>
  ) : null;

  const handleMediaPress = () => {
    if (uploading) return;
    if (failed) { onRetry?.(message); return; }
    if (message.mediaType === 'video') setPlaying(true);
    else onOpenImage?.(message.id);
  };

  // ── Shared location card (opens the device maps app) ──────────────────────
  const openLocation = () => {
    const { latitude, longitude } = message;
    if (latitude == null || longitude == null) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
    Linking.openURL(url).catch(() => { /* no maps handler available */ });
  };

  const renderLocation = () => {
    if (!isLocation) return null;
    return (
      <Pressable
        onPress={openLocation}
        accessibilityRole="button"
        accessibilityLabel={t('chat.openInMaps')}
        style={[styles.locationCard, { borderColor: isMine ? 'rgba(255,255,255,0.25)' : theme.colors.border }]}
      >
        <View style={styles.locationMap}>
          <LocationPreviewMap latitude={message.latitude as number} longitude={message.longitude as number} mode={theme.mode} />
        </View>
        <View style={styles.locationFooter}>
          <Feather name="navigation" size={13} color={isMine ? theme.colors.textOnPrimary : theme.colors.primary} />
          <AppText variant="bodySm" numberOfLines={1} style={{ color: isMine ? theme.colors.textOnPrimary : theme.colors.textPrimary, fontWeight: '600' }}>
            {t('chat.openInMaps')}
          </AppText>
        </View>
      </Pressable>
    );
  };

  const renderMedia = () => {
    if (!message.mediaUrl || isAudio || isFile) return null;

    if (message.mediaType === 'video') {
      return (
        <Pressable
          onPress={handleMediaPress}
          style={styles.videoTile}
          accessibilityRole="button"
          accessibilityLabel={failed ? t('chat.retryVideoUpload') : t('chat.playVideo')}
        >
          <VideoThumb uri={message.mediaUrl} style={StyleSheet.absoluteFill} />
          <View style={styles.videoScrim} />
          {overlayNode ?? (
            <View style={styles.playCircle}>
              <Feather name="play" size={22} color="#fff" style={{ marginLeft: 3 }} />
            </View>
          )}
        </Pressable>
      );
    }

    return (
      <Pressable onPress={handleMediaPress} accessibilityRole="imagebutton" accessibilityLabel={failed ? t('chat.retryPhotoUpload') : t('chat.viewPhoto')}>
        <Image source={{ uri: message.mediaUrl }} style={styles.image} resizeMode="cover" />
        {overlayNode ? <View style={styles.imageOverlay}>{overlayNode}</View> : null}
      </Pressable>
    );
  };

  const bubbleStyle = [
    styles.bubble,
    !deleted && hasMedia ? styles.bubbleMedia : null,
    message.replyTo && !hasMedia ? { minWidth: message.replyTo.mediaType ? 200 : 150 } : null,
    { borderWidth: 1.5 },
    isMine
      ? { backgroundColor: theme.colors.primary, borderBottomRightRadius: 4, borderColor: highlighted ? HIGHLIGHT : 'transparent' }
      : { backgroundColor: theme.colors.card, borderBottomLeftRadius: 4, borderColor: highlighted ? HIGHLIGHT : theme.colors.border },
  ];

  // Deleted-for-everyone tombstone (no media/text/actions).
  if (deleted) {
    return (
      <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
        <View style={bubbleStyle}>
          <View style={styles.deletedRow}>
            <Feather name="slash" size={13} color={metaColor} />
            <AppText variant="body" style={{ color: isMine ? 'rgba(255,255,255,0.85)' : theme.colors.textSecondary, fontStyle: 'italic', marginLeft: 6 }}>
              {t('chat.deletedMessage')}
            </AppText>
          </View>
          <View style={styles.meta}>
            <AppText variant="caption" style={{ color: metaColor }}>{time}</AppText>
          </View>
        </View>
      </View>
    );
  }

  const canLongPress = !!onLongPress && !pending && !failed;
  const hasReactions = !!message.reactions && message.reactions.length > 0;
  const bubble = (
    <View style={[styles.row, isMine ? styles.rowMine : styles.rowTheirs]}>
      <View style={[styles.bubbleWrap, hasReactions ? styles.bubbleWrapReacted : null]}>
      <Animated.View style={pressStyle}>
      <Pressable
        onLongPress={canLongPress ? () => onLongPress!(message) : undefined}
        onPressIn={canLongPress ? () => { pressScale.value = withTiming(0.97, { duration: 110 }); } : undefined}
        onPressOut={canLongPress ? () => { pressScale.value = withTiming(1, { duration: 130 }); } : undefined}
        delayLongPress={250}
        style={bubbleStyle}
      >
        {message.forwarded ? (
          <View style={styles.forwardedRow}>
            <Feather name="corner-up-right" size={11} color={metaColor} />
            <AppText variant="caption" style={{ color: metaColor, fontStyle: 'italic', marginLeft: 4 }}>
              {t('chat.forwarded')}
            </AppText>
          </View>
        ) : null}
        {renderQuote()}
        {renderMedia()}
        {renderLocation()}

        {isAudio && message.mediaUrl ? (
          failed ? (
            <Pressable onPress={() => onRetry?.(message)} style={styles.audioFailed} accessibilityRole="button" accessibilityLabel={t('chat.retryVoice')}>
              <Feather name="rotate-ccw" size={16} color={isMine ? '#fff' : theme.colors.danger} />
              <AppText variant="bodySm" style={{ color: isMine ? '#fff' : theme.colors.danger, marginLeft: 8 }}>{t('chat.tapToRetry')}</AppText>
            </Pressable>
          ) : (
            <VoiceMessage uri={message.mediaUrl} mine={isMine} />
          )
        ) : null}

        {isFile ? (
          <FileMessage
            message={message}
            mine={isMine}
            uploading={uploading}
            failed={failed}
            progress={message.uploadProgress ?? 0}
            onRetry={() => onRetry?.(message)}
          />
        ) : null}

        {hasBody ? (
          <>
            <AppText
              variant="body"
              numberOfLines={isLongText && !expanded ? 12 : undefined}
              style={{
                color: isMine ? theme.colors.textOnPrimary : theme.colors.textPrimary,
                marginHorizontal: hasMedia ? 10 : 0,
                marginTop: hasMedia ? 8 : 0,
              }}
            >
              {message.body}
            </AppText>
            {isLongText ? (
              <Pressable
                onPress={() => setExpanded((v) => !v)}
                hitSlop={6}
                accessibilityRole="button"
                style={{ marginHorizontal: hasMedia ? 10 : 0, marginTop: 2 }}
              >
                <AppText
                  variant="bodySm"
                  style={{ color: isMine ? '#fff' : theme.colors.primary, fontWeight: '700' }}
                >
                  {expanded ? t('chat.readLess') : t('chat.readMore')}
                </AppText>
              </Pressable>
            ) : null}
          </>
        ) : null}

        <View style={[styles.meta, hasMedia && !hasBody ? styles.metaOnMedia : null]}>
          {message.starred ? (
            <Ionicons name="star" size={11} color={hasMedia && !hasBody ? '#fff' : metaColor} style={{ marginRight: 1 }} />
          ) : null}
          <AppText variant="caption" style={{ color: hasMedia && !hasBody ? '#fff' : metaColor }}>{time}</AppText>
          {message.editedAt ? (
            <AppText variant="caption" style={{ color: hasMedia && !hasBody ? '#fff' : metaColor }}>{t('chat.edited')}</AppText>
          ) : null}
          {renderTicks()}
        </View>
      </Pressable>
      </Animated.View>

      {hasReactions ? (
        <View
          style={[
            styles.reactionChip,
            isMine ? styles.reactionChipMine : styles.reactionChipTheirs,
            { backgroundColor: theme.colors.card, borderColor: theme.colors.border },
          ]}
        >
          <AppText variant="caption" style={styles.reactionText}>
            {message.reactions!.map((r) => r.emoji).join(' ')}
          </AppText>
        </View>
      ) : null}
      </View>

      {playing && message.mediaUrl ? (
        <VideoPlayerModal uri={message.mediaUrl} onClose={() => setPlaying(false)} />
      ) : null}
    </View>
  );

  // Swipe right to reply (disabled for still-uploading / failed bubbles).
  if (onReply && !pending && !failed) {
    return (
      <SwipeToReply mine={isMine} scrollGesture={scrollGesture} onReply={() => onReply(message)}>
        {bubble}
      </SwipeToReply>
    );
  }
  return bubble;
};

const styles = StyleSheet.create({
  row: { width: '100%', paddingHorizontal: 16, marginBottom: 8 },
  rowMine: { alignItems: 'flex-end' },
  rowTheirs: { alignItems: 'flex-start' },
  bubbleWrap: {
    position: 'relative',
    maxWidth: '80%',
  },
  // Extra bottom room so the overlapping reaction pill isn't clipped by the next row.
  bubbleWrapReacted: { marginBottom: 12 },
  bubble: {
    maxWidth: '100%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  bubbleMedia: {
    padding: 4,
    overflow: 'hidden',
  },
  quote: {
    flexDirection: 'row',
    alignItems: 'stretch',
    alignSelf: 'stretch',
    borderRadius: 7,
    overflow: 'hidden',
    marginBottom: 4,
  },
  // Taller quote so a media reply can show a big, square, edge-to-edge thumb.
  quoteWithThumb: { minHeight: 54 },
  quoteBar: { width: 3 },
  quoteBody: { flex: 1, paddingHorizontal: 8, paddingVertical: 4, justifyContent: 'center' },
  quoteThumb: { width: 54, backgroundColor: 'rgba(0,0,0,0.06)' },
  quoteSnippet: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  image: {
    width: MEDIA_W,
    height: MEDIA_W * 0.78,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  videoTile: {
    width: MEDIA_W,
    height: MEDIA_W * 0.62,
    borderRadius: 14,
    backgroundColor: '#0D1B2A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  videoScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  playCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  overlayText: {
    color: '#fff',
    fontWeight: '700',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  metaOnMedia: {
    position: 'absolute',
    right: 10,
    bottom: 8,
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 0,
  },
  check: { marginBottom: -1 },
  locationCard: {
    width: MEDIA_W,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  locationMap: {
    height: 120,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  locationFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  audioFailed: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, width: 200 },
  deletedRow: { flexDirection: 'row', alignItems: 'center' },
  forwardedRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  // Reaction pill overlaps the bottom edge of the bubble, on the inner side
  // (bottom-left of my bubble, bottom-right of theirs), WhatsApp-style.
  reactionChip: {
    position: 'absolute',
    bottom: -12,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  reactionChipMine: { left: 6 },
  reactionChipTheirs: { right: 6 },
  reactionText: { fontSize: 12, lineHeight: 16 },
});
