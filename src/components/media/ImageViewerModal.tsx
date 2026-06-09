import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { DismissibleFullscreen } from './DismissibleFullscreen';

interface ImageViewerModalProps {
  uri: string;
  onClose: () => void;
}

/**
 * Fullscreen photo viewer with the native iOS-style drag-to-dismiss. Mount it
 * conditionally when a photo is tapped. Tap anywhere or drag down to close.
 */
export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({ uri, onClose }) => (
  <DismissibleFullscreen onClose={onClose} tapToClose>
    <Image source={{ uri }} style={styles.image} resizeMode="contain" />
  </DismissibleFullscreen>
);

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
