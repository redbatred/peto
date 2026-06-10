import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from '../typography/AppText';
import { PrimaryButton } from '../buttons/PrimaryButton';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  description,
  onRetry,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const resolvedTitle = title ?? t('misc.somethingWentWrong');
  const resolvedDescription = description ?? t('misc.unexpectedError');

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
        {resolvedTitle}
      </AppText>

      <AppText
        variant="body"
        color="secondary"
        align="center"
        style={{ marginTop: 6 }}
      >
        {resolvedDescription}
      </AppText>

      {onRetry ? (
        <View style={{ marginTop: 20, width: '100%' }}>
          <PrimaryButton label={t('common.retry')} onPress={onRetry} fullWidth />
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
