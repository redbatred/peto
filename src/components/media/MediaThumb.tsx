import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { VideoPlayerModal } from './VideoPlayerModal';
import { ImageViewerModal } from './ImageViewerModal';
import type { ClinicMedia } from '@/types';

interface MediaThumbProps {
  item: ClinicMedia;
  size?: number;
  /** When provided, shows a delete badge. */
  onRemove?: () => void;
}

/**
 * A rounded photo/video thumbnail. Tapping a photo opens a fullscreen viewer;
 * tapping a video opens it in the OS player. Shared by the clinic gallery,
 * service media, and their editors.
 */
export const MediaThumb: React.FC<MediaThumbProps> = ({ item, size = 96, onRemove }) => {
  const theme = useTheme();
  const [viewerOpen, setViewerOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const isVideo = item.type === 'video';

  const handlePress = () => {
    if (isVideo) setPlaying(true);
    else setViewerOpen(true);
  };

  return (
    <View>
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={isVideo ? 'Play video' : 'View photo'}
        style={[
          styles.thumb,
          { width: size, height: size, borderRadius: 14, backgroundColor: isVideo ? '#0D1B2A' : theme.colors.surface },
        ]}
      >
        {isVideo ? (
          <View style={styles.playCircle}>
            <Feather name="play" size={18} color="#fff" style={{ marginLeft: 2 }} />
          </View>
        ) : (
          <Image source={{ uri: item.url }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} contentFit="cover" transition={150} cachePolicy="memory-disk" />
        )}
      </Pressable>

      {onRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Remove"
          style={[styles.remove, { backgroundColor: theme.colors.danger, borderColor: theme.colors.card }]}
        >
          <Feather name="x" size={12} color="#fff" />
        </Pressable>
      ) : null}

      {viewerOpen ? <ImageViewerModal uri={item.url} onClose={() => setViewerOpen(false)} /> : null}

      {playing ? <VideoPlayerModal uri={item.url} onClose={() => setPlaying(false)} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  thumb: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  playCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center', justifyContent: 'center',
  },
  remove: {
    position: 'absolute', top: -6, right: -6,
    width: 22, height: 22, borderRadius: 11, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
});
