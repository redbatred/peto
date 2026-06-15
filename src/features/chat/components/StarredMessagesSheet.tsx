import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { AppText } from '@/components/typography/AppText';
import type { ChatMessage, ChatSender } from '@/types';

interface StarredMessagesSheetProps {
  messages: ChatMessage[];
  loading: boolean;
  meSide: ChatSender;
  peerName: string;
  /** Jump to a starred message in the thread. */
  onJump: (id: string) => void;
  /** Unstar a message (removed from the list instantly). */
  onUnstar: (id: string) => void;
  onClose: () => void;
}

/** WhatsApp-style "Starred messages" list for a conversation (shared by both sides). */
export const StarredMessagesSheet: React.FC<StarredMessagesSheetProps> = ({
  messages, loading, meSide, peerName, onJump, onUnstar, onClose,
}) => {
  const { t } = useTranslation();
  const theme = useTheme();
  // Hide an unstarred row immediately, without waiting for a refetch.
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const visible = messages.filter((m) => !removed.has(m.id));

  const preview = (m: ChatMessage): string => {
    if (m.body.trim()) return m.body;
    if (m.mediaType === 'video') return t('chat.video');
    if (m.mediaType === 'audio') return t('chat.recording');
    if (m.mediaType === 'file') return m.fileName ?? t('chat.document');
    if (m.mediaUrl) return t('chat.photo');
    return '';
  };

  return (
    <BottomSheet onClose={onClose}>
      <AppText variant="h3" style={styles.title}>{t('chat.starredMessages')}</AppText>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : visible.length === 0 ? (
        <AppText variant="bodySm" color="secondary" style={{ paddingVertical: 16 }}>
          {t('chat.noStarred')}
        </AppText>
      ) : (
        <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled">
          {visible.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => { onClose(); onJump(m.id); }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surface : 'transparent' }]}
            >
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color="secondary" numberOfLines={1}>
                  {(m.senderType === meSide ? t('chat.you') : peerName)} · {format(new Date(m.createdAt), 'MMM d')}
                </AppText>
                <AppText variant="body" numberOfLines={2}>{preview(m)}</AppText>
              </View>
              <Pressable
                onPress={() => { setRemoved((prev) => new Set(prev).add(m.id)); onUnstar(m.id); }}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('chat.unstar')}
                style={styles.unstar}
              >
                <Ionicons name="star" size={20} color={theme.colors.warning} />
              </Pressable>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  title: { marginBottom: 6 },
  center: { paddingVertical: 24, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 10 },
  unstar: { padding: 4 },
});
