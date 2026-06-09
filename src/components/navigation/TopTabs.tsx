import React from 'react';
import { Pressable, ScrollView, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';

export interface TopTabItem {
  key: string;
  label: string;
}

interface TopTabsProps {
  tabs: TopTabItem[];
  activeKey: string;
  onTabPress: (key: string) => void;
  style?: ViewStyle;
}

export const TopTabs: React.FC<TopTabsProps> = ({
  tabs,
  activeKey,
  onTabPress,
  style,
}) => {
  const theme = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.contentContainer}
      style={[styles.scroll, style]}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onTabPress(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={[
              styles.tab,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: isActive
                  ? theme.colors.primary
                  : theme.colors.surface,
              },
            ]}
          >
            <AppText
              variant="label"
              style={{
                color: isActive
                  ? theme.colors.textOnPrimary
                  : theme.colors.textSecondary,
              }}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
});
