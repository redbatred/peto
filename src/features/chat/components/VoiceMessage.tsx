import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

// Decorative waveform heights (0..1) for a WhatsApp-like voice bar.
const BARS = [0.4, 0.7, 1, 0.55, 0.8, 0.45, 0.7, 0.5, 0.9, 0.4, 0.65, 0.85, 0.5, 0.75, 0.45, 0.6, 0.9, 0.5];

function fmt(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

interface VoiceMessageProps {
  uri: string;
  mine: boolean;
}

/** Compact voice-message player: play/pause, a progress waveform, and duration. */
export const VoiceMessage: React.FC<VoiceMessageProps> = ({ uri, mine }) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);

  const playing = !!status.playing;
  const duration = status.duration || 0;
  const current = status.currentTime || 0;
  const progress = duration > 0 ? Math.min(current / duration, 1) : 0;

  const toggle = () => {
    if (playing) {
      player.pause();
      return;
    }
    if (status.didJustFinish || (duration > 0 && current >= duration - 0.05)) {
      player.seekTo(0);
    }
    player.play();
  };

  const fg = mine ? '#FFFFFF' : theme.colors.primary;
  const dim = mine ? 'rgba(255,255,255,0.4)' : theme.colors.border;
  const timeColor = mine ? 'rgba(255,255,255,0.75)' : theme.colors.textTertiary;
  const shown = playing || current > 0 ? current : duration;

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

      <View style={styles.wave}>
        {BARS.map((h, i) => {
          const active = i / BARS.length <= progress;
          return <View key={i} style={[styles.bar, { height: 5 + h * 16, backgroundColor: active ? fg : dim }]} />;
        })}
      </View>

      <AppText variant="caption" style={[styles.time, { color: timeColor }]}>{fmt(shown)}</AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  wave: { flexDirection: 'row', alignItems: 'center', height: 22, gap: 2.5, flexShrink: 1 },
  bar: { width: 3, borderRadius: 2 },
  time: { minWidth: 28, textAlign: 'right' },
});
