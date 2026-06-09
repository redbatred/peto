import { useCallback, useRef } from 'react';
import { BackHandler, Platform, ToastAndroid } from 'react-native';
import { useFocusEffect } from 'expo-router';

interface Options {
  /** Is the current route a top-level tab (not a pushed detail screen)? */
  isTabRoot: boolean;
  /** Is the current route the home / dashboard tab? */
  isHome: boolean;
  /** Navigate to the home / dashboard tab. */
  goHome: () => void;
}

/**
 * Android hardware-back behavior for a bottom-tab layout:
 *   - On a pushed detail screen: default back (pop) is left untouched.
 *   - On any non-home tab: back returns to the home / dashboard tab.
 *   - On the home tab: a first back press shows a "press again to exit" toast;
 *     a second press within 2s lets the OS close the app.
 * No-op on iOS (there is no hardware back button).
 */
export function useTabBarBackHandler({ isTabRoot, isHome, goHome }: Options) {
  const lastBackPress = useRef(0);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return undefined;

      const onBackPress = () => {
        // Pushed detail screen: let the default pop happen.
        if (!isTabRoot) return false;

        // Non-home tab: go back to home instead of exiting.
        if (!isHome) {
          goHome();
          return true;
        }

        // Home tab: require a second back press within 2s to exit.
        const now = Date.now();
        if (now - lastBackPress.current < 2000) {
          return false; // allow default -> exit app
        }
        lastBackPress.current = now;
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        return true;
      };

      const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => sub.remove();
    }, [isTabRoot, isHome, goHome]),
  );
}
