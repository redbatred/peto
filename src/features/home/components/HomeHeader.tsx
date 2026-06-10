import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { IconButton } from '@/components/buttons/IconButton';
import { RemindersIcon } from '@/components/icons';

function greetingKey(): string {
  const h = new Date().getHours();
  if (h < 12) return 'home.greetingMorning';
  if (h < 17) return 'home.greetingAfternoon';
  return 'home.greetingEvening';
}

interface HomeHeaderProps {
  fullName: string;
  avatarUrl?: string | null;
  subtitle?: string;
  hasUnread?: boolean;
  onNotificationsPress?: () => void;
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  fullName,
  avatarUrl,
  subtitle,
  hasUnread = false,
  onNotificationsPress,
}) => {
  const theme  = useTheme();
  const { t }  = useTranslation();
  const first  = fullName.split(' ')[0] || t('misc.there');
  const initials =
    fullName
      .split(' ')
      .map((n) => n[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <View style={styles.row}>
      {/* Avatar */}
      <View
        style={[
          styles.avatar,
          { backgroundColor: theme.colors.primary, borderRadius: theme.radii.pill },
        ]}
      >
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
        ) : initials ? (
          <AppText variant="h3" style={{ color: theme.colors.textInverse }}>
            {initials}
          </AppText>
        ) : (
          <Feather name="user" size={22} color={theme.colors.textInverse} />
        )}
      </View>

      {/* Greeting text */}
      <View style={styles.textBlock}>
        <AppText variant="bodySm" color="secondary">
          {t(greetingKey())}
        </AppText>
        <View style={styles.nameRow}>
          <AppText variant="h2">{first}</AppText>
        </View>
        {subtitle ? (
          <AppText variant="caption" color="tertiary" style={styles.subtitle}>
            {subtitle}
          </AppText>
        ) : null}
      </View>

      {/* Right actions */}
      <View style={styles.rightActions}>
        <IconButton
          accessibilityLabel={t('settings.notifications')}
          variant="soft"
          tone="neutral"
          onPress={onNotificationsPress}
          icon={
            <RemindersIcon
              size={20}
              variant={theme.mode}
              alertColor={hasUnread ? undefined : 'transparent'}
            />
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 46,
    height: 46,
  },
  textBlock: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  waveEmoji: {
    fontSize: 20,
    lineHeight: 26,
  },
  subtitle: {
    marginTop: 2,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
