import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import type { ReportReason } from '@/types';

interface ChatModerationMenuProps {
  blockedByMe: boolean;
  onReport: (reason: ReportReason) => void;
  onBlock: () => void;
  onUnblock: () => void;
}

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam',          label: 'Spam' },
  { value: 'harassment',    label: 'Harassment or bullying' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'other',         label: 'Something else' },
];

/** Overflow menu for a chat thread: report, block/unblock. */
export const ChatModerationMenu: React.FC<ChatModerationMenuProps> = ({
  blockedByMe,
  onReport,
  onBlock,
  onUnblock,
}) => {
  const theme = useTheme();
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
      <Pressable onPress={() => setMenuOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Conversation options">
        <Feather name="more-vertical" size={22} color={theme.colors.textPrimary} />
      </Pressable>

      {/* Action menu */}
      {menuOpen ? (
        <BottomSheet onClose={() => setMenuOpen(false)}>
          <AppText variant="h4" style={styles.sheetTitle}>Options</AppText>
          <Row icon="flag" label="Report" onPress={() => { setMenuOpen(false); setReasonOpen(true); }} />
          {blockedByMe ? (
            <Row icon="user-check" label="Unblock" onPress={() => { setMenuOpen(false); onUnblock(); }} />
          ) : (
            <Row icon="slash" label="Block" danger onPress={() => { setMenuOpen(false); onBlock(); }} />
          )}
        </BottomSheet>
      ) : null}

      {/* Report reason picker */}
      {reasonOpen ? (
        <BottomSheet onClose={() => setReasonOpen(false)}>
          <AppText variant="h4" style={styles.sheetTitle}>Why are you reporting?</AppText>
          {REASONS.map((r) => (
            <Row key={r.value} icon="chevron-right" label={r.label} onPress={() => { setReasonOpen(false); onReport(r.value); }} />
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
