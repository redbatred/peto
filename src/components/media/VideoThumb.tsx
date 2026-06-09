import React, { useState } from 'react';
import { Image, StyleSheet, type ImageStyle, type StyleProp } from 'react-native';

interface VideoThumbProps {
  /** The video URL. The poster is served alongside it at `<url>.jpg`. */
  uri: string;
  style?: StyleProp<ImageStyle>;
}

/**
 * Lightweight video cover frame. Instead of mounting a video player per list
 * item (which starves real playback), it shows the static poster JPEG the
 * server generates next to each uploaded video (`<video>.jpg`). Renders nothing
 * for local (still-uploading) videos or if the poster is missing, letting the
 * parent's dark tile + play button show through.
 */
export const VideoThumb: React.FC<VideoThumbProps> = ({ uri, style }) => {
  const [failed, setFailed] = useState(false);

  // Local file URIs (mid-upload) have no server poster yet.
  const poster = uri && !uri.startsWith('file') && !uri.startsWith('content') ? `${uri}.jpg` : null;
  if (!poster || failed) return null;

  return (
    <Image
      source={{ uri: poster }}
      style={[StyleSheet.absoluteFill, style]}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
};
