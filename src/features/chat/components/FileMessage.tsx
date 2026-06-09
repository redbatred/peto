import React from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import type { ChatMessage } from '@/types';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

function iconFor(name: string): FeatherName {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (['xls', 'xlsx', 'csv', 'numbers'].includes(ext)) return 'grid';
  if (['ppt', 'pptx', 'key'].includes(ext)) return 'monitor';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return 'archive';
  if (['mp3', 'wav', 'aac', 'flac'].includes(ext)) return 'music';
  if (['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'pages'].includes(ext)) return 'file-text';
  return 'file';
}

function fmtSize(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

interface FileMessageProps {
  message: ChatMessage;
  mine: boolean;
  uploading: boolean;
  failed: boolean;
  progress: number;
  onRetry?: () => void;
}

/** Document/file attachment bubble: icon, name, size, tap to open. */
export const FileMessage: React.FC<FileMessageProps> = ({ message, mine, uploading, failed, progress, onRetry }) => {
  const theme = useTheme();
  const name = message.fileName ?? 'Document';
  const ext = (name.includes('.') ? name.split('.').pop() ?? '' : '').toUpperCase();
  const fg = mine ? '#FFFFFF' : theme.colors.primary;
  const sub = mine ? 'rgba(255,255,255,0.72)' : theme.colors.textTertiary;

  const onPress = () => {
    if (uploading) return;
    if (failed) { onRetry?.(); return; }
    if (message.mediaUrl) Linking.openURL(message.mediaUrl).catch(() => undefined);
  };

  const meta = failed
    ? 'Tap to retry'
    : uploading
      ? `${Math.round(progress * 100)}%`
      : [ext, fmtSize(message.fileSize ?? 0)].filter(Boolean).join('  ·  ');

  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="button" accessibilityLabel={`Document ${name}`}>
      <View style={[styles.iconBox, { backgroundColor: mine ? 'rgba(255,255,255,0.2)' : theme.colors.primarySoft }]}>
        {uploading ? (
          <ActivityIndicator color={fg} size="small" />
        ) : (
          <Feather name={failed ? 'rotate-ccw' : iconFor(name)} size={20} color={fg} />
        )}
      </View>
      <View style={styles.info}>
        <AppText variant="bodySm" numberOfLines={2} style={{ color: mine ? '#FFFFFF' : theme.colors.textPrimary, fontWeight: '600' }}>
          {name}
        </AppText>
        <AppText variant="caption" style={{ color: sub, marginTop: 1 }}>{meta}</AppText>
      </View>
      {!uploading && !failed ? <Feather name="download" size={18} color={sub} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', width: 224, gap: 10, paddingVertical: 2 },
  iconBox: { width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
});
