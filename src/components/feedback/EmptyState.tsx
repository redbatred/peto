import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';
import { PrimaryButton } from '../buttons/PrimaryButton';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onActionPress,
}) => {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      {icon ? (
        <View
          style={[
            styles.iconWrap,
            {
              borderRadius: theme.radii.xxl,
            },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <AppText variant="h3" align="center" style={{ marginTop: 16 }}>
        {title}
      </AppText>
      {description ? (
        <AppText
          variant="body"
          color="secondary"
          align="center"
          style={{ marginTop: 6 }}
        >
          {description}
        </AppText>
      ) : null}
      {actionLabel ? (
        <View style={{ marginTop: 20, width: '100%' }}>
          <PrimaryButton
            label={actionLabel}
            onPress={onActionPress}
            fullWidth
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    // Fill the parent width so a full-width action button has a real container
    // to span (otherwise the shrink-wrapped content pushes it off-center).
    alignSelf: 'stretch',
    width: '100%',
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },
  iconWrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
