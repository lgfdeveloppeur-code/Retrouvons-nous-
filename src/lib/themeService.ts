export type AppThemeId = 'bordeaux' | 'foret' | 'ocre' | 'nuit';

export interface AppThemeOption {
  id: AppThemeId;
  label: string;
  subtitle: string;
  bg: string;
  accent: string;
  secondary: string;
  themeColor: string;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'bordeaux',
    label: 'Bordeaux & Lin',
    subtitle: 'Classique chaleureux',
    bg: '#FAF8F5',
    accent: '#7C223D',
    secondary: '#2E5A46',
    themeColor: '#7C223D',
  },
  {
    id: 'foret',
    label: 'Forêt & Ivoire',
    subtitle: 'Doux et apaisant',
    bg: '#F4F7F4',
    accent: '#245440',
    secondary: '#8A692C',
    themeColor: '#245440',
  },
  {
    id: 'ocre',
    label: 'Ambre & Sable',
    subtitle: 'Solaires et cosy',
    bg: '#FBF6EE',
    accent: '#8B4A23',
    secondary: '#375A4C',
    themeColor: '#8B4A23',
  },
  {
    id: 'nuit',
    label: 'Velours Nuit',
    subtitle: 'Sombre intimiste',
    bg: '#161318',
    accent: '#A83B58',
    secondary: '#4E8F72',
    themeColor: '#161318',
  },
];

const THEME_STORAGE_KEY = 'rn_theme_v1';

export function isValidThemeId(raw: unknown): raw is AppThemeId {
  return raw === 'bordeaux' || raw === 'foret' || raw === 'ocre' || raw === 'nuit';
}

export function loadSavedTheme(): AppThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'bordeaux';
}

export function applyAppTheme(themeId: AppThemeId): void {
  const safe: AppThemeId = isValidThemeId(themeId) ? themeId : 'bordeaux';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, safe);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', safe);
    const meta = document.querySelector('meta[name="theme-color"]');
    const def = APP_THEMES.find((t) => t.id === safe) || APP_THEMES[0];
    if (meta) meta.setAttribute('content', def.themeColor);
  }
}
