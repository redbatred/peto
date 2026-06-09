import React from 'react';
import { StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { DismissibleFullscreen } from './DismissibleFullscreen';

interface VideoPlayerModalProps {
  /** Video URL to play. Render this component only when there is a uri. */
  uri: string;
  onClose: () => void;
}

/**
 * Fullscreen in-app video player (expo-video) with native iOS-style
 * drag-to-dismiss. Mount it conditionally when a video is tapped; it autoplays
 * with native controls and unmounts on close. A vertical drag dismisses while
 * taps/horizontal gestures reach the video controls.
 */
export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({ uri, onClose }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });

  return (
    <DismissibleFullscreen onClose={onClose}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="contain"
        nativeControls
        surfaceType="textureView"
      />
    </DismissibleFullscreen>
  );
};

const styles = StyleSheet.create({
  video: { width: '100%', height: '100%' },
});
