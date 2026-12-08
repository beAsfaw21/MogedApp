import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'mogedlab_theme_v1';

export function resolveStoredTheme(raw: string | null | undefined): ThemeMode {
  return raw === 'light' ? 'light' : 'dark';
}

export function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    return resolveStoredTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'dark';
  }
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export interface ChartPalette {
  mode: ThemeMode;
  plotBg: string;
  surfaceBg: string;
  insetBg: string;
  border: string;
  grid: string;
  gridStrong: string;
  axis: string;
  tick: string;
  textPrimary: string;
  textSecondary: string;
  tracePrimary: string;
  traceSecondary: string;
  traceMessage: string;
  traceDemod: string;
  traceEnvelope: string;
  traceFourier: string;
  traceCyanLabel: string;
  bwShadeFill: string;
  bwShadeStroke: string;
  carrierMarker: string;
  crosshair: string;
  crosshairDot: string;
  accentGlow: string;
}

export function getChartPalette(theme: ThemeMode): ChartPalette {
  if (theme === 'light') {
    return {
      mode: 'light',
      plotBg: '#f9fbfe',
      surfaceBg: '#ffffff',
      insetBg: '#edf3fa',
      border: '#d8e1ed',
      grid: 'rgba(23, 36, 58, 0.08)',
      gridStrong: 'rgba(23, 36, 58, 0.15)',
      axis: 'rgba(23, 36, 58, 0.32)',
      tick: '#52647b',
      textPrimary: '#17243a',
      textSecondary: '#344763',
      tracePrimary: '#087f8c',
      traceSecondary: '#5556b8',
      traceMessage: '#0f8a5f',
      traceDemod: '#c96a09',
      traceEnvelope: '#6d4aff',
      traceFourier: '#c0266a',
      traceCyanLabel: '#066974',
      bwShadeFill: 'rgba(8, 127, 140, 0.09)',
      bwShadeStroke: 'rgba(8, 127, 140, 0.42)',
      carrierMarker: 'rgba(85, 86, 184, 0.48)',
      crosshair: 'rgba(8, 127, 140, 0.72)',
      crosshairDot: '#087f8c',
      accentGlow: 'rgba(8, 127, 140, 0.12)',
    };
  }

  return {
    mode: 'dark',
    plotBg: '#0d1219',
    surfaceBg: '#1c222b',
    insetBg: '#202833',
    border: '#303945',
    grid: 'rgba(181, 191, 204, 0.08)',
    gridStrong: 'rgba(181, 191, 204, 0.16)',
    axis: 'rgba(181, 191, 204, 0.28)',
    tick: '#9aa6b5',
    textPrimary: '#f1f4f8',
    textSecondary: '#b5bfcc',
    tracePrimary: '#35c6c8',
    traceSecondary: '#6fa8ff',
    traceMessage: '#3dd6a3',
    traceDemod: '#f5b041',
    traceEnvelope: '#9185f6',
    traceFourier: '#e879b9',
    traceCyanLabel: '#47d3d5',
    bwShadeFill: 'rgba(53, 198, 200, 0.08)',
    bwShadeStroke: 'rgba(53, 198, 200, 0.34)',
    carrierMarker: 'rgba(145, 133, 246, 0.42)',
    crosshair: 'rgba(53, 198, 200, 0.6)',
    crosshairDot: '#35c6c8',
    accentGlow: 'rgba(53, 198, 200, 0.16)',
  };
}

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readInitialTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota / privacy mode failures
    }
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme: (next) => setThemeState(next === 'light' ? 'light' : 'dark'),
      toggleTheme: () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    }),
    [theme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'dark',
      isDark: true,
      setTheme: () => undefined,
      toggleTheme: () => undefined,
    };
  }
  return ctx;
}

export function useChartTheme(): ChartPalette {
  const { theme } = useTheme();
  return useMemo(() => getChartPalette(theme), [theme]);
}
