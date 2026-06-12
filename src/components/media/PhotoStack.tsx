import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { VideoPlayerModal } from './VideoPlayerModal';
import type { ClinicMedia } from '@/types';

interface PhotoStackProps {
  media: ClinicMedia[];
  /** Size of the front card (height is a touch taller). */
  size?: number;
}

// Fan transforms for the (up to 3) cards in the row preview: front upright on
// top, the rest fanned out behind it like a hand of cards.
const FAN_ROT = ['0deg', '-11deg', '12deg'];
const FAN_TX = [0, -9, 11];
const FAN_TY = [0, 2, 5];

/**
 * A service's photos shown as a little fanned stack of cards. Tapping opens a
 * full-screen deck you can swipe through, with a card-flip / cover-flow feel.
 */
export const PhotoStack: React.FC<PhotoStackProps> = ({ media, size = 54 }) => {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  if (!media || media.length === 0) return null;

  const cards = media.slice(0, 3);
  const cardW = size;
  const cardH = size + 6;
  const wrapW = cardW + 26;
  const wrapH = cardH + 12;
  const left = (wrapW - cardW) / 2;
  const top = (wrapH - cardH) / 2;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="View photos"
        style={{ width: wrapW, height: wrapH }}
      >
        {cards.map((m, i) => (
          <View
            key={`${m.url}-${i}`}
            style={[
              styles.card,
              {
                width: cardW,
                height: cardH,
                left,
                top,
                borderColor: theme.colors.card,
                backgroundColor: m.type === 'video' ? '#0D1B2A' : theme.colors.surface,
                zIndex: cards.length - i,
                transform: [{ translateX: FAN_TX[i] }, { translateY: FAN_TY[i] }, { rotateZ: FAN_ROT[i] }],
                transformOrigin: '50% 100%',
              },
            ]}
          >
            {m.type === 'image' ? (
              <Image source={{ uri: m.url }} style={styles.fill} contentFit="cover" transition={150} cachePolicy="memory-disk" />
            ) : (
              <View style={styles.playSmall}>
                <Feather name="play" size={13} color="#fff" style={{ marginLeft: 1 }} />
              </View>
            )}
          </View>
        ))}

        {media.length > 1 ? (
          <View style={[styles.count, { backgroundColor: theme.colors.overlay }]}>
            <Feather name="layers" size={9} color="#fff" />
            <AppText variant="caption" style={styles.countText}>{media.length}</AppText>
          </View>
        ) : null}
      </Pressable>

      {open ? <PhotoDeckViewer media={media} onClose={() => setOpen(false)} /> : null}
    </>
  );
};

// ── Full-screen swipeable deck ──────────────────────────────────────────────

const PhotoDeckViewer: React.FC<{ media: ClinicMedia[]; onClose: () => void }> = ({ media, onClose }) => {
  const { width, height } = useWindowDimensions();
  const scrollX = useSharedValue(0);
  const [videoUri, setVideoUri] = useState<string | null>(null);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.viewerRoot}>
        <Animated.ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {media.map((m, i) => (
            <DeckCard
              key={`${m.url}-${i}`}
              item={m}
              index={i}
              scrollX={scrollX}
              width={width}
              height={height}
              onPlay={setVideoUri}
            />
          ))}
        </Animated.ScrollView>

        {media.length > 1 ? <Dots count={media.length} scrollX={scrollX} width={width} /> : null}

        <Pressable onPress={onClose} style={styles.close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Feather name="x" size={22} color="#fff" />
        </Pressable>
      </View>

      {videoUri ? <VideoPlayerModal uri={videoUri} onClose={() => setVideoUri(null)} /> : null}
    </Modal>
  );
};

const DeckCard: React.FC<{
  item: ClinicMedia;
  index: number;
  scrollX: { value: number };
  width: number;
  height: number;
  onPlay: (uri: string) => void;
}> = ({ item, index, scrollX, width, height, onPlay }) => {
  const animStyle = useAnimatedStyle(() => {
    const input = [(index - 1) * width, index * width, (index + 1) * width];
    const scale = interpolate(scrollX.value, input, [0.82, 1, 0.82], Extrapolation.CLAMP);
    const rotateZ = interpolate(scrollX.value, input, [12, 0, -12], Extrapolation.CLAMP);
    const translateY = interpolate(scrollX.value, input, [26, 0, 26], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, input, [0.55, 1, 0.55], Extrapolation.CLAMP);
    return { opacity, transform: [{ scale }, { rotateZ: `${rotateZ}deg` }, { translateY }] };
  });

  return (
    <View style={{ width, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ width: width * 0.82, height: height * 0.64 }, styles.deckCard, animStyle]}>
        {item.type === 'image' ? (
          <Image source={{ uri: item.url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} cachePolicy="memory-disk" />
        ) : (
          <Pressable onPress={() => onPlay(item.url)} style={styles.deckVideo}>
            <View style={styles.playBig}>
              <Feather name="play" size={28} color="#fff" style={{ marginLeft: 3 }} />
            </View>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
};

const Dots: React.FC<{ count: number; scrollX: { value: number }; width: number }> = ({ count, scrollX, width }) => (
  <View style={styles.dots}>
    {Array.from({ length: count }).map((_, i) => (
      <Dot key={i} index={i} scrollX={scrollX} width={width} />
    ))}
  </View>
);

const Dot: React.FC<{ index: number; scrollX: { value: number }; width: number }> = ({ index, scrollX, width }) => {
  const style = useAnimatedStyle(() => {
    const input = [(index - 1) * width, index * width, (index + 1) * width];
    const w = interpolate(scrollX.value, input, [6, 18, 6], Extrapolation.CLAMP);
    const opacity = interpolate(scrollX.value, input, [0.4, 1, 0.4], Extrapolation.CLAMP);
    return { width: w, opacity };
  });
  return <Animated.View style={[styles.dot, style]} />;
};

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  fill: { ...StyleSheet.absoluteFillObject, borderRadius: 10 },
  playSmall: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countText: { color: '#fff', fontWeight: '700', marginLeft: 3, fontSize: 10 },
  // Viewer
  viewerRoot: { flex: 1, backgroundColor: 'rgba(0,0,0,0.93)', justifyContent: 'center' },
  deckCard: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0D1B2A',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  deckVideo: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  playBig: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: {
    position: 'absolute',
    top: 52,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
});
