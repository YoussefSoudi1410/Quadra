export type ThemeMode = 'light' | 'dark';

export interface QuadraSettings {
  theme: ThemeMode;
  precision: number;
  defaultTolerance: string;
  defaultMaxIter: string;
  showGridDefault: boolean;
}

const SETTINGS_KEY = 'quadra_settings_v1';

export const DEFAULT_SETTINGS: QuadraSettings = {
  theme: 'light',
  precision: 6,
  defaultTolerance: '1e-6',
  defaultMaxIter: '100',
  showGridDefault: true,
};

export function loadSettings(): QuadraSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<QuadraSettings>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      precision:
        typeof parsed.precision === 'number' && parsed.precision >= 2 && parsed.precision <= 12
          ? Math.round(parsed.precision)
          : DEFAULT_SETTINGS.precision,
      defaultTolerance:
        typeof parsed.defaultTolerance === 'string' && parsed.defaultTolerance.trim()
          ? parsed.defaultTolerance.trim()
          : DEFAULT_SETTINGS.defaultTolerance,
      defaultMaxIter:
        typeof parsed.defaultMaxIter === 'string' && parsed.defaultMaxIter.trim()
          ? parsed.defaultMaxIter.trim()
          : DEFAULT_SETTINGS.defaultMaxIter,
      showGridDefault:
        typeof parsed.showGridDefault === 'boolean'
          ? parsed.showGridDefault
          : DEFAULT_SETTINGS.showGridDefault,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: QuadraSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyTheme(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}
