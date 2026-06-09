import React, { useState } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/theme';
import { useChatWallpaper } from '@/store/chatWallpaperStore';
import { getPreset } from '../wallpapers';
import { DoodleField } from './DoodleField';
import { WallpaperGradient } from './WallpaperGradient';

/**
 * Full-bleed chat wallpaper behind the message list. A custom photo wins;
 * otherwise it renders the selected doodle preset ('default' follows the theme).
 */
export const ChatBackground: React.FC = () => {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const presetId = useChatWallpaper((s) => s.presetId);
  const customUri = useChatWallpaper((s) => s.customUri);
  const [imgFailed, setImgFailed] = useState(false);

  if (customUri && !imgFailed) {
    return (
      <Image
        source={{ uri: customUri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const preset = getPreset(presetId);
  const isDefault = preset.id === 'default';
  const bg = isDefault ? theme.colors.background : preset.background ?? theme.colors.background;
  const color = isDefault ? theme.colors.textPrimary : preset.doodleColor!;
  const opacity = isDefault ? (theme.mode === 'dark' ? 0.06 : 0.05) : preset.doodleOpacity ?? 0.1;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }]} pointerEvents="none">
      {preset.gradient ? (
        <WallpaperGradient width={width} height={height} colors={preset.gradient} gradId="chat-bg" />
      ) : null}
      <DoodleField width={width} height={height} color={color} opacity={opacity} />
    </View>
  );
};
