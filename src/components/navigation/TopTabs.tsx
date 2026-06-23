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
      alwaysBounceHorizontal={false}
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
    // Never let the strip be squeezed vertically by sibling flex children, or
    // the rounded pills clip at the top/bottom.
    flexGrow: 0,
    flexShrink: 0,
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    // Vertical breathing room so the pill backgrounds render fully (no clip).
    paddingVertical: 6,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    minHeight: 38,
    justifyContent: 'center',
  },
});
