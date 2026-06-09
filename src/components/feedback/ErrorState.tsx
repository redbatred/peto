import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';
import { PrimaryButton } from '../buttons/PrimaryButton';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  description = 'An unexpected error occurred. Please try again.',
  onRetry,
}) => {
  const theme = useTheme();

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.iconWrap,
          {
            borderRadius: theme.radii.xxl,
          },
        ]}
      >
        <Feather name="alert-circle" size={32} color={theme.colors.accent} />
      </View>

      <AppText variant="h3" align="center" style={{ marginTop: 16 }}>
        {title}
      </AppText>

      <AppText
        variant="body"
        color="secondary"
        align="center"
        style={{ marginTop: 6 }}
      >
        {description}
      </AppText>

      {onRetry ? (
        <View style={{ marginTop: 20, width: '100%' }}>
          <PrimaryButton label="Try Again" onPress={onRetry} fullWidth />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  iconWrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
