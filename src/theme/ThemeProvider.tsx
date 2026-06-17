import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import { secureStorage } from '@/lib/secureStorage';
import { AppTheme, darkTheme, lightTheme } from './theme';

export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'peto-theme-preference';

interface ThemeContextValue {
  theme: AppTheme;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ProviderProps {
  children: React.ReactNode;
  initialPreference?: ThemePreference;
}

function resolveTheme(
  preference: ThemePreference,
  systemScheme: ColorSchemeName,
): AppTheme {
  if (preference === 'light') return lightTheme;
  if (preference === 'dark') return darkTheme;
  return systemScheme === 'dark' ? darkTheme : lightTheme;
}

export const ThemeProvider: React.FC<ProviderProps> = ({
  children,
  initialPreference = 'system',
}) => {
  const [preference, setPreferenceState] =
    useState<ThemePreference>(initialPreference);
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName>(
    Appearance.getColorScheme() ?? 'light',
  );

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme ?? 'light');
    });
    return () => sub.remove();
  }, []);

  // Restore the saved preference once on launch (system stays the default until
  // the user has explicitly chosen light/dark/system at least once).
  useEffect(() => {
    let active = true;
    void secureStorage.getItem(STORAGE_KEY).then((saved) => {
      if (active && (saved === 'light' || saved === 'dark' || saved === 'system')) {
        setPreferenceState(saved);
      }
    });
    return () => { active = false; };
  }, []);

  // A user choice updates state AND persists it, so it survives an app restart.
  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    void secureStorage.setItem(STORAGE_KEY, next);
  }, []);

  const theme = useMemo(
    () => resolveTheme(preference, systemScheme),
    [preference, systemScheme],
  );

  const toggle = useCallback(() => {
    const current = resolveTheme(preference, systemScheme).mode;
    setPreference(current === 'dark' ? 'light' : 'dark');
  }, [preference, systemScheme, setPreference]);

  const value = useMemo(
    () => ({ theme, preference, setPreference, toggle }),
    [theme, preference, setPreference, toggle],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function useTheme(): AppTheme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx.theme;
}

export function useThemeController() {
  const ctx = useContext(ThemeContext);
  if (!ctx)
    throw new Error('useThemeController must be used inside <ThemeProvider>');
  return ctx;
}
