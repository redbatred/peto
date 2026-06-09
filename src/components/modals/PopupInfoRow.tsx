import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { CalendarBlank } from 'phosphor-react-native';
import { AppText } from '@/components/typography/AppText';
import { useTheme } from '@/theme';

export interface PopupInfoRowProps {
  title: string;
  subtitle?: string;
  imageUri?: string;
  fallbackInitials?: string;
  rightText?: string;
}

export const PopupInfoRow: React.FC<PopupInfoRowProps> = ({
  title,
  subtitle,
  imageUri,
  fallbackInitials,
  rightText,
}) => {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.divider,
        },
      ]}
    >
      <View style={styles.left}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.fallback, { backgroundColor: theme.colors.primarySoft }]}>
            <AppText variant="caption" color="brand" weight="700">
              {(fallbackInitials ?? '?').slice(0, 2).toUpperCase()}
            </AppText>
          </View>
        )}
        <View style={styles.meta}>
          <AppText variant="bodySm" weight="700" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" color="secondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>

      {rightText ? (
        <View style={styles.right}>
          <CalendarBlank size={16} color={theme.colors.textSecondary} weight="bold" />
          <AppText variant="bodySm" color="secondary" align="right">
            {rightText}
          </AppText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
