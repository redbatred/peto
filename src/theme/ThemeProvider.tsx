import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import { AppTheme, darkTheme, lightTheme } from './theme';

export type ThemePreference = 'system' | 'light' | 'dark';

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
  const [preference, setPreference] =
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

  const theme = useMemo(
    () => resolveTheme(preference, systemScheme),
    [preference, systemScheme],
  );

  const toggle = useCallback(() => {
    setPreference((prev) => {
      const current = resolveTheme(prev, systemScheme).mode;
      return current === 'dark' ? 'light' : 'dark';
    });
  }, [systemScheme]);

  const value = useMemo(
    () => ({ theme, preference, setPreference, toggle }),
    [theme, preference, toggle],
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
