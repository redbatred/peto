import React from 'react';
import { Platform } from 'react-native';
import '@/i18n';               // initialise i18next (side-effect)
import '@/i18n/languageStore'; // start language-preference hydration at boot
import '@/lib/notifications/messageActions'; // defines + registers the chat notification-action task (side-effect)
import { initSentry, withSentry } from '@/lib/monitoring/sentry';

// Initialise crash reporting as early as possible (no-op without a DSN).
initSentry();
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/lib/onlineManager'; // wires React Query online state to NetInfo (guarded)
import { ThemeProvider, useTheme } from '@/theme';
import { AppErrorBoundary } from '@/components/feedback/AppErrorBoundary';
import { OtaUpdater } from '@/components/feedback/OtaUpdater';
import { DialogProvider } from '@/components/feedback/DialogProvider';
import { ToastHost } from '@/components/feedback/ToastHost';
import { RealtimeProvider } from '@/lib/realtime/RealtimeProvider';
import { AuthPromptProvider } from '@/lib/auth/AuthPromptProvider';
import { useHydrateUser } from '@/features/auth/hooks/useHydrateUser';
import { PetsProvider } from '@/store/PetsContext';
import { AppointmentsProvider } from '@/store/AppointmentsContext';
import { VaccinesProvider } from '@/store/VaccinesContext';
import { RemindersProvider } from '@/store/RemindersContext';
import { MedicalRecordsProvider } from '@/store/MedicalRecordsContext';
import { PassportProvider } from '@/store/PassportContext';

function ThemedGestureRoot({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {children}
    </GestureHandlerRootView>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});

function RouterStack() {
  const theme = useTheme();
  useHydrateUser();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
        // iOS: native slide so transitions feel snappy AND the interactive
        // swipe-back gesture works (a 'fade' animation disables that gesture and
        // feels sluggish on iOS). Android keeps the existing fade.
        animation: Platform.OS === 'ios' ? 'slide_from_right' : 'fade',
        gestureEnabled: true,
      }}
    >
      <Stack.Screen
        name="(tabs)"
        options={{ headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="onboarding"
        options={{ headerShown: false, animation: 'fade' }}
      />
      <Stack.Screen
        name="sign-in"
        options={{ headerShown: false, animation: 'fade' }}
      />
      <Stack.Screen
        name="sign-up"
        options={{ headerShown: false, animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="add-pet"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="book-appointment"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="add-reminder"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-reminder"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-profile"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-vaccine"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-pet"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="open"
        options={{ headerShown: false, animation: 'none' }}
      />
      <Stack.Screen
        name="peto-plus"
        options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }}
      />
      <Stack.Screen
        name="peto-pro"
        options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }}
      />
      <Stack.Screen
        name="add-vaccine"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="add-record"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="edit-record"
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="pet/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="appointment/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="payment-result/[id]"
        options={{ animation: 'slide_from_right', headerShown: false, gestureEnabled: false }}
      />
      <Stack.Screen
        name="checkout"
        options={{ animation: 'slide_from_bottom', headerShown: false }}
      />
      <Stack.Screen
        name="orders"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="order/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="product/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="forgot-password"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="legal"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="notifications"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="messages"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="chat/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="business-messages"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="business-notifications"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="business-new-booking"
        options={{ presentation: 'modal', animation: 'slide_from_bottom', headerShown: false }}
      />
      <Stack.Screen
        name="business-chat/[id]"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="business-earnings"
        options={{ animation: 'slide_from_right', headerShown: false }}
      />
      <Stack.Screen
        name="business-sign-up"
        options={{ headerShown: false, animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="business-forgot-password"
        options={{ headerShown: false, animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="(business)"
        options={{ headerShown: false, gestureEnabled: false }}
      />
    </Stack>
  );
}

function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ThemedGestureRoot>
            <KeyboardProvider>
              <AppErrorBoundary>
                <OtaUpdater />
                <DialogProvider>
                <RealtimeProvider>
                  <AuthPromptProvider>
                  <PetsProvider>
                    <AppointmentsProvider>
                      <VaccinesProvider>
                        <RemindersProvider>
                          <MedicalRecordsProvider>
                            <PassportProvider>
                              <RouterStack />
                              <ToastHost />
                            </PassportProvider>
                          </MedicalRecordsProvider>
                        </RemindersProvider>
                      </VaccinesProvider>
                    </AppointmentsProvider>
                  </PetsProvider>
                  </AuthPromptProvider>
                </RealtimeProvider>
                </DialogProvider>
              </AppErrorBoundary>
            </KeyboardProvider>
          </ThemedGestureRoot>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

// Wrapped so navigation + render errors reach Sentry (no-op without a DSN).
export default withSentry(RootLayout);
