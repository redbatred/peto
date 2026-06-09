import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { IconButton } from '@/components/buttons/IconButton';
import { RemindersIcon } from '@/components/icons';
import { ChatCircleIcon, MagnifyingGlassIcon } from 'phosphor-react-native';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

interface HomeHeaderProps {
  fullName: string;
  avatarUrl?: string | null;
  subtitle?: string;
  hasUnread?: boolean;
  unreadMessages?: number;
  onMessagesPress?: () => void;
  onNotificationsPress?: () => void;
  /** Opens the "Find clinics" discovery screen. */
  onDiscoverPress?: () => void;
}

export const HomeHeader: React.FC<HomeHeaderProps> = ({
  fullName,
  avatarUrl,
  subtitle,
  hasUnread = false,
  unreadMessages = 0,
  onMessagesPress,
  onNotificationsPress,
  onDiscoverPress,
}) => {
  const theme  = useTheme();
  const first  = fullName.split(' ')[0] || 'there';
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
          {getGreeting()}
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
        {onDiscoverPress ? (
          <IconButton
            accessibilityLabel="Find clinics"
            variant="soft"
            tone="neutral"
            onPress={onDiscoverPress}
            icon={<MagnifyingGlassIcon size={20} color={theme.colors.textPrimary} weight="regular" />}
          />
        ) : null}
        <View>
          <IconButton
            accessibilityLabel="Messages"
            variant="soft"
            tone="neutral"
            onPress={onMessagesPress}
            icon={<ChatCircleIcon size={20} color={theme.colors.textPrimary} weight="regular" />}
          />
          {unreadMessages > 0 ? (
            <View style={[styles.countBadge, { backgroundColor: theme.colors.accent, borderColor: theme.colors.background }]}>
              <AppText style={[styles.countText, { color: theme.colors.textOnPrimary }]}>
                {unreadMessages > 99 ? '99+' : unreadMessages}
              </AppText>
            </View>
          ) : null}
        </View>
        <IconButton
          accessibilityLabel="Notifications"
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
  countBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  countText: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 14,
  },
});
