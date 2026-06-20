import React, { useEffect, useRef } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

// Decorative waveform heights (0..1) for a WhatsApp-like voice bar.
const BARS = [0.4, 0.7, 1, 0.55, 0.8, 0.45, 0.7, 0.5, 0.9, 0.4, 0.65, 0.85, 0.5, 0.75, 0.45, 0.6, 0.9, 0.5];
const DOT = 9;

function fmt(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

interface VoiceMessageProps {
  uri: string;
  mine: boolean;
}

/** Compact voice-message player: play/pause, a smooth progress waveform, duration. */
export const VoiceMessage: React.FC<VoiceMessageProps> = ({ uri, mine }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const playing = !!status.playing;
  const duration = status.duration || 0;
  const current = status.currentTime || 0;
  const finished = !!status.didJustFinish;

  // Progress is animated on the UI thread (0..1) so the fill moves smoothly
  // between expo-audio's sparse status updates, instead of jumping bar to bar.
  const progress = useSharedValue(0);
  const waveW = useSharedValue(0);
  const started = useRef(false);

  useEffect(() => {
    if (finished) {
      // WhatsApp-style: snap the played position back to the start when it ends.
      started.current = false;
      cancelAnimation(progress);
      progress.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.quad) });
      return;
    }
    if (playing && duration > 0) {
      if (!started.current) {
        // Start a single linear fill from the current spot to the end; it runs
        // at 60fps on the UI thread until paused or finished.
        started.current = true;
        progress.value = Math.min(current / duration, 1);
        progress.value = withTiming(1, {
          duration: Math.max(50, (duration - current) * 1000),
          easing: Easing.linear,
        });
      }
    } else if (started.current) {
      started.current = false;
      cancelAnimation(progress);
      if (duration > 0) progress.value = Math.min(current / duration, 1);
    }
  }, [playing, duration, current, finished, progress]);

  const toggle = () => {
    if (playing) { player.pause(); return; }
    if (finished || (duration > 0 && current >= duration - 0.05)) player.seekTo(0);
    player.play();
  };

  const fg = mine ? '#FFFFFF' : theme.colors.primary;
  const dim = mine ? 'rgba(255,255,255,0.4)' : theme.colors.border;
  const timeColor = mine ? 'rgba(255,255,255,0.75)' : theme.colors.textTertiary;
  const shown = playing || current > 0 ? current : duration;

  const clipStyle = useAnimatedStyle(() => ({ width: progress.value * waveW.value }));
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * Math.max(0, waveW.value - DOT) }],
  }));

  const onWaveLayout = (e: LayoutChangeEvent) => { waveW.value = e.nativeEvent.layout.width; };

  const renderBars = (color: string) =>
    BARS.map((h, i) => <View key={i} style={[styles.bar, { height: 5 + h * 16, backgroundColor: color }]} />);

  return (
    <View style={styles.row}>
      <Pressable
        onPress={toggle}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={playing ? t('chat.pauseVoice') : t('chat.playVoice')}
      >
        <Feather name={playing ? 'pause-circle' : 'play-circle'} size={30} color={fg} />
      </Pressable>

      <View style={styles.wave} onLayout={onWaveLayout}>
        {/* Base (unplayed) waveform */}
        {renderBars(dim)}
        {/* Played overlay: a clipped, full-width copy revealed up to `progress` */}
        <Animated.View style={[styles.overlay, clipStyle]} pointerEvents="none">
          <View style={styles.overlayBars}>{renderBars(fg)}</View>
        </Animated.View>
        {/* Scrubber dot */}
        <Animated.View style={[styles.dot, { backgroundColor: fg }, dotStyle]} pointerEvents="none" />
      </View>

      <AppText variant="caption" style={[styles.time, { color: timeColor }]}>{fmt(shown)}</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  wave: { flexDirection: 'row', alignItems: 'center', height: 22, gap: 2.5, flexShrink: 1 },
  bar: { width: 3, borderRadius: 2 },
  overlay: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  overlayBars: { position: 'absolute', left: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 2.5 },
  dot: { position: 'absolute', left: 0, width: DOT, height: DOT, borderRadius: DOT / 2, top: (22 - DOT) / 2 },
  time: { minWidth: 28, textAlign: 'right' },
});
