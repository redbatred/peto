import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import type { ReportReason } from '@/types';

interface ChatModerationMenuProps {
  blockedByMe?: boolean;
  onReport?: (reason: ReportReason) => void;
  onBlock?: () => void;
  onUnblock?: () => void;
  /** Open the "Starred messages" view (omitted hides the entry). */
  onStarred?: () => void;
  /** Open the wallpaper / chat-background picker (omitted hides the entry). */
  onWallpaper?: () => void;
}

/** Overflow menu for a chat thread: wallpaper, starred messages, report, block. */
export const ChatModerationMenu: React.FC<ChatModerationMenuProps> = ({
  blockedByMe = false,
  onReport,
  onBlock,
  onUnblock,
  onStarred,
  onWallpaper,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const REASONS: { value: ReportReason; label: string }[] = [
    { value: 'spam',          label: t('chat.reasonSpam') },
    { value: 'harassment',    label: t('chat.reasonHarassment') },
    { value: 'inappropriate', label: t('chat.reasonInappropriate') },
    { value: 'other',         label: t('chat.reasonOther') },
  ];
  const [menuOpen, setMenuOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);

  const Row: React.FC<{ icon: React.ComponentProps<typeof Feather>['name']; label: string; danger?: boolean; onPress: () => void }> = ({
    icon, label, danger, onPress,
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surface : 'transparent' }]}
      accessibilityRole="button"
    >
      <Feather name={icon} size={18} color={danger ? theme.colors.danger : theme.colors.textPrimary} />
      <AppText variant="body" style={{ color: danger ? theme.colors.danger : theme.colors.textPrimary }}>{label}</AppText>
    </Pressable>
  );

  return (
    <>
      <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('chat.conversationOptions')}>
        <Feather name="more-vertical" size={22} color={theme.colors.textPrimary} />
      </Pressable>

      {/* Action menu */}
      {menuOpen ? (
        <BottomSheet onClose={() => setMenuOpen(false)}>
          <AppText variant="h4" style={styles.sheetTitle}>{t('chat.options')}</AppText>
          {onWallpaper ? (
            <Row icon="image" label={t('chat.changeWallpaper')} onPress={() => { setMenuOpen(false); onWallpaper(); }} />
          ) : null}
          {onStarred ? (
            <Row icon="star" label={t('chat.starredMessages')} onPress={() => { setMenuOpen(false); onStarred(); }} />
          ) : null}
          {onReport ? (
            <Row icon="flag" label={t('chat.report')} onPress={() => { setMenuOpen(false); setReasonOpen(true); }} />
          ) : null}
          {blockedByMe && onUnblock ? (
            <Row icon="user-check" label={t('chat.unblock')} onPress={() => { setMenuOpen(false); onUnblock(); }} />
          ) : !blockedByMe && onBlock ? (
            <Row icon="slash" label={t('chat.block')} danger onPress={() => { setMenuOpen(false); onBlock(); }} />
          ) : null}
        </BottomSheet>
      ) : null}

      {/* Report reason picker */}
      {reasonOpen ? (
        <BottomSheet onClose={() => setReasonOpen(false)}>
          <AppText variant="h4" style={styles.sheetTitle}>{t('chat.reportReasonTitle')}</AppText>
          {REASONS.map((r) => (
            <Row key={r.value} icon="chevron-right" label={r.label} onPress={() => { setReasonOpen(false); onReport?.(r.value); }} />
          ))}
        </BottomSheet>
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  sheetTitle: { marginBottom: 8, paddingHorizontal: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
});
