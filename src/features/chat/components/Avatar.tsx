import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
}

/** Circular avatar that falls back to initials on a branded tint. */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 48 }) => {
  const theme = useTheme();
  const initials = name
    .split(' ')
    .map((n) => n[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
        transition={150}
        cachePolicy="memory-disk"
        accessible
        accessibilityRole="image"
        accessibilityLabel={name}
      />
    );
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={name}
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.colors.primarySoft },
      ]}
    >
      <AppText variant="bodySm" style={{ color: theme.colors.primary, fontWeight: '700' }}>
        {initials || '?'}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
});
