import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const PROFILE_SCENE = require('../../../public/assets/profile-scene.png');
const RATIO = 697 / 1513; // trimmed scene aspect (height / width)

interface ProfileFooterSceneProps {
  /** Extra spacing above the scene. */
  marginTop?: number;
  /** How far to pull the scene down (its lower part tucks under the tab bar). */
  pullDown?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shared, edge-to-edge decorative scene meant to sit as the LAST item in a
 * profile scroll, so it's only revealed once you scroll to the bottom. It spans
 * the full screen width regardless of the parent's horizontal padding (it is
 * window-width and centered, so it bleeds symmetrically past the padding).
 *
 * It is purely decorative: pointerEvents="none" so it never intercepts taps on
 * the buttons it visually overlaps.
 */
export const ProfileFooterScene: React.FC<ProfileFooterSceneProps> = ({
  marginTop = -100,
  pullDown = 48,
  style,
}) => {
  const { width } = useWindowDimensions();
  return (
    <View
      pointerEvents="none"
      style={[
        { width, height: width * RATIO, alignSelf: 'center', marginTop, marginBottom: -pullDown },
        style,
      ]}
    >
      <Image
        source={PROFILE_SCENE}
        style={styles.fill}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
});
