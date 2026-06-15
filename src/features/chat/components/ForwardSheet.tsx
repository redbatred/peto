import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { AppText } from '@/components/typography/AppText';
import { Avatar } from './Avatar';

export interface ForwardTarget {
  id: string;
  title: string;
  avatarUrl?: string | null;
}

interface ForwardSheetProps {
  targets: ForwardTarget[];
  onPick: (conversationId: string) => void;
  onClose: () => void;
}

/** Pick a conversation to forward a message into (WhatsApp "Forward to…"). */
export const ForwardSheet: React.FC<ForwardSheetProps> = ({ targets, onPick, onClose }) => {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <BottomSheet onClose={onClose}>
      <AppText variant="h3" style={styles.title}>{t('chat.forwardTo')}</AppText>
      {targets.length === 0 ? (
        <AppText variant="bodySm" color="secondary" style={{ paddingVertical: 16 }}>
          {t('chat.noConversations')}
        </AppText>
      ) : (
        <ScrollView style={{ maxHeight: 360 }} keyboardShouldPersistTaps="handled">
          {targets.map((tgt) => (
            <Pressable
              key={tgt.id}
              onPress={() => { onClose(); onPick(tgt.id); }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.colors.surface : 'transparent' }]}
            >
              {tgt.avatarUrl ? (
                <Image source={{ uri: tgt.avatarUrl }} style={styles.avatar} />
              ) : (
                <Avatar name={tgt.title} size={40} />
              )}
              <AppText variant="body" numberOfLines={1} style={{ flex: 1, marginLeft: 12 }}>
                {tgt.title}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  title: { marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
});
