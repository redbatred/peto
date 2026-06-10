import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';

import { Card } from './Card';
import { CardIconBox } from './CardIconBox';
import { AppText } from '@/components/typography/AppText';
import { IconButton } from '@/components/buttons/IconButton';
import { useTheme } from '@/theme';
import { SERVER_BASE_URL } from '@/lib/config';
import type { PetDocument } from '@/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface DocumentCardProps {
  document:       PetDocument;
  onDeletePress?: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const DocumentCard: React.FC<DocumentCardProps> = ({ document, onDeletePress }) => {
  const theme = useTheme();
  const { t } = useTranslation();

  const isPdf  = document.mimeType === 'application/pdf';
  const iconName = isPdf ? 'file-text' : 'image';

  const handleOpen = () => {
    Linking.openURL(`${SERVER_BASE_URL}${document.fileUrl}`);
  };

  const meta = `${formatBytes(document.sizeBytes)}  ·  ${format(new Date(document.createdAt), 'dd MMM yyyy')}`;

  return (
    <Card onPress={handleOpen} style={styles.card}>
      <View style={styles.row}>
        <CardIconBox
          tone="primary"
          icon={<Feather name={iconName as any} size={20} color={theme.colors.primary} />}
        />

        <View style={styles.content}>
          <AppText variant="body" numberOfLines={1} style={styles.name}>
            {document.name}
          </AppText>
          <AppText variant="caption" color="secondary">
            {meta}
          </AppText>
        </View>

        {onDeletePress && (
          <IconButton
            icon={<Feather name="trash-2" size={16} color={theme.colors.danger} />}
            variant="ghost"
            size="sm"
            tone="neutral"
            accessibilityLabel={t('misc.deleteDocument')}
            onPress={onDeletePress}
          />
        )}
      </View>
    </Card>
  );
};

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    paddingVertical: 12,
  },
  row: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            12,
  },
  content: {
    flex:           1,
    gap:            2,
  },
  name: {
    flexShrink: 1,
  },
});
