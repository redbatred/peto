import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import type { ChatMessage } from '@/types';

const W = 236;
const GAP = 3;
const HALF = (W - GAP) / 2;
const READ_TICK = '#4FC3F7';

interface AlbumBubbleProps {
  messages: ChatMessage[];
  isMine: boolean;
  highlighted?: boolean;
  /** Open a photo in the shared conversation gallery (swipe across all photos). */
  onOpenImage?: (messageId: string) => void;
}

/**
 * WhatsApp-style album: several photos sent together render as one grid bubble
 * (2 = side by side, 3 = one tall + two, 4+ = 2x2 with a "+N" overlay). Tapping
 * any photo opens the swipeable fullscreen gallery at that index.
 */
export const AlbumBubble: React.FC<AlbumBubbleProps> = ({ messages, isMine, highlighted, onOpenImage }) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const last = messages[messages.length - 1];
  const count = messages.length;

  const time = (() => {
    try { return format(new Date(last.createdAt), 'HH:mm'); }
    catch { return ''; }
  })();
  const read = !!last.readAt;
  const delivered = read || !!last.deliveredAt;

  const cell = (msg: ChatMessage, i: number, w: number, h: number, plus?: number) => (
    <Pressable key={msg.id} onPress={() => onOpenImage?.(msg.id)} style={{ width: w, height: h }} accessibilityRole="imagebutton" accessibilityLabel={t('chat.viewPhoto')}>
      <Image source={{ uri: msg.mediaUrl ?? undefined }} style={styles.img} resizeMode="cover" />
      {plus ? (
        <View style={styles.plus}>
          <AppText variant="h3" style={styles.plusText}>+{plus}</AppText>
        </View>
      ) : null}
    </Pressable>
  );

  const renderGrid = () => {
    if (count === 2) {
      return (
        <View style={styles.gridRow}>
          {cell(messages[0], 0, HALF, HALF)}
          {cell(messages[1], 1, HALF, HALF)}
        </View>
      );
    }
    if (count === 3) {
      return (
        <View style={styles.gridRow}>
          {cell(messages[0], 0, HALF, HALF * 2 + GAP)}
          <View style={styles.gridCol}>
            {cell(messages[1], 1, HALF, HALF)}
            {cell(messages[2], 2, HALF, HALF)}
          </View>
        </View>
      );
    }
    const extra = count - 4;
    return (
      <View style={styles.gridCol}>
        <View style={styles.gridRow}>
          {cell(messages[0], 0, HALF, HALF)}
          {cell(messages[1], 1, HALF, HALF)}
        </View>
        <View style={styles.gridRow}>
          {cell(messages[2], 2, HALF, HALF)}
          {cell(messages[3], 3, HALF, HALF, extra > 0 ? extra : undefined)}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.row, isMine ? styles.mine : styles.theirs]}>
      <View
        style={[
          styles.album,
          highlighted ? { borderColor: '#F59E0B', borderWidth: 2 } : { borderWidth: 2, borderColor: 'transparent' },
        ]}
      >
        {renderGrid()}
        <View style={styles.meta}>
          <AppText variant="caption" style={styles.metaText}>{time}</AppText>
          {isMine ? (
            <Ionicons
              name={delivered ? 'checkmark-done' : 'checkmark'}
              size={16}
              color={read ? READ_TICK : 'rgba(255,255,255,0.9)'}
              style={{ marginLeft: 3 }}
            />
          ) : null}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { width: '100%', paddingHorizontal: 16, marginBottom: 8 },
  mine: { alignItems: 'flex-end' },
  theirs: { alignItems: 'flex-start' },
  album: { width: W + 4, borderRadius: 16, overflow: 'hidden' },
  gridRow: { flexDirection: 'row', gap: GAP },
  gridCol: { gap: GAP },
  img: { width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.06)' },
  plus: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusText: { color: '#fff', fontWeight: '700' },
  meta: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 9,
  },
  metaText: { color: '#fff' },
});
