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
      plotBg: '#f8fafd',
      surfaceBg: '#ffffff',
      insetBg: '#eef3fa',
      border: '#cbd5e1',
      grid: 'rgba(15, 23, 42, 0.08)',
      gridStrong: 'rgba(15, 23, 42, 0.14)',
      axis: 'rgba(15, 23, 42, 0.28)',
      tick: '#475569',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      tracePrimary: '#0284c7',
      traceSecondary: '#2563eb',
      traceMessage: '#059669',
      traceDemod: '#d97706',
      traceEnvelope: '#7c3aed',
      traceFourier: '#db2777',
      traceCyanLabel: '#0369a1',
      bwShadeFill: 'rgba(2, 132, 199, 0.10)',
      bwShadeStroke: 'rgba(2, 132, 199, 0.38)',
      carrierMarker: 'rgba(124, 58, 237, 0.45)',
      crosshair: 'rgba(2, 132, 199, 0.7)',
      crosshairDot: '#0284c7',
      accentGlow: 'rgba(2, 132, 199, 0.12)',
    };
  }

  return {
    mode: 'dark',
    plotBg: '#060913',
    surfaceBg: '#0b1120',
    insetBg: '#050811',
    border: '#1e293b',
    grid: 'rgba(148, 163, 184, 0.10)',
    gridStrong: 'rgba(148, 163, 184, 0.18)',
    axis: 'rgba(148, 163, 184, 0.25)',
    tick: '#94a3b8',
    textPrimary: '#f8fafc',
    textSecondary: '#cbd5e1',
    tracePrimary: '#06b6d4',
    traceSecondary: '#60a5fa',
    traceMessage: '#34d399',
    traceDemod: '#f59e0b',
    traceEnvelope: '#a78bfa',
    traceFourier: '#f472b6',
    traceCyanLabel: '#67e8f9',
    bwShadeFill: 'rgba(6, 182, 212, 0.08)',
    bwShadeStroke: 'rgba(6, 182, 212, 0.25)',
    carrierMarker: 'rgba(167, 139, 250, 0.35)',
    crosshair: 'rgba(34, 211, 238, 0.6)',
    crosshairDot: '#22d3ee',
    accentGlow: 'rgba(6, 182, 212, 0.20)',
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
