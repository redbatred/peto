import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { ChatCircleIcon } from 'phosphor-react-native';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { RemindersIcon } from '@/components/icons';

const MARK_LIGHT = require('../../../../public/assets/peto-logo.png');
const MARK_DARK = require('../../../../public/assets/peto-logo-dark.png');

interface BusinessHeaderProps {
  paddingHorizontal?: number;
  /** When provided, title-mode is used instead of logo-mode. */
  title?: string;
  /** Right pill content - defaults to bell icon. */
  rightIcon?: React.ReactNode;
  onLeftPress?: () => void;
  onRightPress?: () => void;
  /** Opens the messages inbox (shows a chat icon when provided). */
  onMessagesPress?: () => void;
  /** Unread message indicator on the chat icon. */
  hasUnread?: boolean;
  /** When true, the left pill shows a back-arrow. Otherwise the left side is empty. */
  backMode?: boolean;
}

export const BusinessHeader: React.FC<BusinessHeaderProps> = ({
  paddingHorizontal = 20,
  title,
  rightIcon,
  onLeftPress,
  onRightPress,
  onMessagesPress,
  hasUnread = false,
  backMode = false,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const pillStyle = {
    width: 44,
    height: 44,
    borderRadius: theme.radii.xl,
    backgroundColor: theme.colors.secondarySoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };

  const ChatPill = onMessagesPress ? (
    <Pressable style={pillStyle} onPress={onMessagesPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('business.a11yMessages')}>
      <ChatCircleIcon size={20} color={theme.colors.textSecondary} weight="regular" />
      {hasUnread ? <View style={[styles.dot, { backgroundColor: theme.colors.accent, borderColor: theme.colors.background }]} /> : null}
    </Pressable>
  ) : null;

  if (title) {
    // ── Title mode (inner screens) ─────────────────────────────────────────
    return (
      <View style={[styles.row, { paddingHorizontal, paddingTop: 16, paddingBottom: 12 }]}>
        {backMode ? (
          <Pressable style={pillStyle} onPress={onLeftPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.back')}>
            <Feather name="arrow-left" size={20} color={theme.colors.textSecondary} />
          </Pressable>
        ) : (
          <View style={{ width: 44, height: 44 }} />
        )}

        {/* Absolutely centred title so it's independent of button widths */}
        <View style={styles.titleAbsolute}>
          <AppText variant="h2">{title}</AppText>
        </View>

        <View style={styles.rightGroup}>
          {ChatPill}
          {rightIcon !== undefined ? (
            <Pressable style={pillStyle} onPress={onRightPress} hitSlop={8}>
              {rightIcon}
            </Pressable>
          ) : !onMessagesPress ? (
            <View style={{ width: 44, height: 44 }} />
          ) : null}
        </View>
      </View>
    );
  }

  // ── Logo mode (dashboard) ──────────────────────────────────────────────────
  return (
    <View style={[styles.row, { paddingHorizontal, paddingTop: 16, paddingBottom: 12 }]}>
      <View style={styles.logoRow}>
        <Image
          source={theme.mode === 'dark' ? MARK_DARK : MARK_LIGHT}
          style={{ width: 36, height: 36 }}
          resizeMode="contain"
        />
        <View style={{ marginLeft: 6 }}>
          <AppText variant="h4" style={{ lineHeight: 18 }}>Peto</AppText>
          <AppText variant="caption" color="brand" style={{ lineHeight: 14, marginTop: -2 }}>
            {t('business.headerBusiness')}
          </AppText>
        </View>
      </View>

      <View style={styles.rightGroup}>
        {onMessagesPress ? (
          <Pressable onPress={onMessagesPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('business.a11yMessages')}>
            <ChatCircleIcon size={22} color={theme.colors.textPrimary} weight="regular" />
            {hasUnread ? <View style={[styles.dot, { backgroundColor: theme.colors.accent, borderColor: theme.colors.background }]} /> : null}
          </Pressable>
        ) : null}
        <Pressable onPress={onRightPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('business.a11yNotifications')}>
          <RemindersIcon size={22} variant={theme.mode} alertColor="transparent" />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleAbsolute: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
