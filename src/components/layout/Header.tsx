import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  style?: ViewStyle;
}

const ICON_BTN_SIZE = 40;

/**
 * Screen-level header. Renders a back button on the left when `onBack` is
 * provided, a centred title + optional subtitle, and an optional right slot
 * (e.g. an IconButton or Badge). All three columns are the same width so the
 * title stays visually centred even when only one side has content.
 */
export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightSlot,
  style,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {onBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={onBack}
          style={({ pressed }) => [
            styles.iconBtn,
            {
              backgroundColor: pressed
                ? theme.colors.surface
                : theme.colors.card,
              borderRadius: theme.radii.md,
            },
          ]}
        >
          <Feather name="arrow-left" size={20} color={theme.colors.textPrimary} />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}

      <View style={styles.titleBlock}>
        {title ? (
          <AppText variant="h2" numberOfLines={1} align="center">
            {title}
          </AppText>
        ) : null}
        {subtitle ? (
          <AppText
            variant="bodySm"
            color="secondary"
            numberOfLines={1}
            align="center"
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {rightSlot ? (
        <View style={styles.right}>{rightSlot}</View>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  iconBtn: {
    width: ICON_BTN_SIZE,
    height: ICON_BTN_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  right: {
    width: ICON_BTN_SIZE,
    alignItems: 'flex-end',
  },
  placeholder: {
    width: ICON_BTN_SIZE,
  },
});
