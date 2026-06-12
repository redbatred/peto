import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { AppText } from '@/components/typography/AppText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { reportError } from '@/lib/monitoring/sentry';

interface Props {
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * App-wide error boundary. Without this, any render-time exception in a screen
 * unmounts the whole React tree and leaves the user on a blank screen with no
 * way out. Here we catch it, log it, and show a friendly themed fallback with a
 * "Try again" action that re-mounts the subtree (recovers from transient errors).
 *
 * Rendered INSIDE ThemeProvider so the fallback can use the app theme.
 */
export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[AppErrorBoundary]', error, info.componentStack);
    reportError(error, { componentStack: info.componentStack });
  }

  private reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return <ErrorFallback onReset={this.reset} />;
    }
    return this.props.children;
  }
}

const ErrorFallback: React.FC<{ onReset: () => void }> = ({ onReset }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View style={styles.center}>
        <View style={styles.iconBox}>
          <Feather name="alert-triangle" size={34} color={theme.colors.danger} />
        </View>
        <AppText variant="h2" style={styles.title}>
          {t('misc.somethingWentWrong')}
        </AppText>
        <AppText variant="body" color="secondary" style={styles.message}>
          {t('misc.errorBoundaryMessage')}
        </AppText>
        <PrimaryButton
          label={t('common.retry')}
          fullWidth
          onPress={onReset}
          accessibilityLabel={t('common.retry')}
          style={styles.button}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root:    { flex: 1 },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  iconBox: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  title:   { textAlign: 'center', marginBottom: 8 },
  message: { textAlign: 'center', marginBottom: 28 },
  button:  { alignSelf: 'stretch' },
});
