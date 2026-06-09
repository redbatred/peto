import React from 'react';
import { Image, useWindowDimensions, type ImageStyle, type StyleProp } from 'react-native';

const PROFILE_SCENE = require('../../../public/assets/profile-scene.png');
const RATIO = 697 / 1513; // trimmed scene aspect (height / width)

interface ProfileFooterSceneProps {
  /** Extra spacing above the scene. */
  marginTop?: number;
  /** How far to pull the scene down (its lower part tucks under the tab bar). */
  pullDown?: number;
  style?: StyleProp<ImageStyle>;
}

/**
 * Shared, edge-to-edge decorative scene meant to sit as the LAST item in a
 * profile scroll, so it's only revealed once you scroll to the bottom. It spans
 * the full screen width regardless of the parent's horizontal padding (it is
 * window-width and centered, so it bleeds symmetrically past the padding).
 */
export const ProfileFooterScene: React.FC<ProfileFooterSceneProps> = ({
  marginTop = 8,
  pullDown = 120,
  style,
}) => {
  const { width } = useWindowDimensions();
  return (
    <Image
      source={PROFILE_SCENE}
      style={[
        { width, height: width * RATIO, alignSelf: 'center', marginTop, marginBottom: -pullDown },
        style,
      ]}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
    />
  );
};
