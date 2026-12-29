import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface FollowedItem {
  id: string;
  type: 'match' | 'athlete' | 'team';
  label: string;
}

export interface UserPreferences {
  preferredLocality: string;
  preferredSports: string[];
  language: 'en' | 'ta';
  followedItems: FollowedItem[];
  /** 'system' (default) follows the OS colour scheme, incl. live changes. */
  theme: ThemePreference;
  /** Phase 1 unified animation preferences (sound defaults OFF). */
  animationIntensity: 'Full' | 'Subtle' | 'Off';
  animationFrequency: 'All' | 'Major' | 'Off';
  animationLanguage: 'EN' | 'TA' | 'Both';
  disabledCategories: string[];
  scorerNonCoreTakeover: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reducedMotionMode: 'follow-system' | 'always' | 'never';
}

interface PreferencesContextValue extends UserPreferences {
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  toggleFollow: (item: FollowedItem) => void;
  isFollowed: (id: string) => boolean;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

export const systemPrefersLight = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: light)').matches;

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  return systemPrefersLight() ? 'light' : 'dark';
}

export function applyResolvedTheme(resolved: ResolvedTheme) {
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = resolved === 'light' ? '#f3f6f4' : '#060b19';
}

const STORAGE_KEY = 'sports_ghuru_preferences_v1';

const DEFAULT_PREFS: UserPreferences = {
  preferredLocality: '',
  preferredSports: ['Cricket', 'Badminton'],
  language: 'en',
  followedItems: [],
  theme: 'system',
  animationIntensity: 'Full',
  animationFrequency: 'All',
  animationLanguage: 'Both',
  disabledCategories: [],
  scorerNonCoreTakeover: false,
  soundEnabled: false,
  hapticsEnabled: true,
  reducedMotionMode: 'follow-system',
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  const persist = (next: UserPreferences) => {
    setPrefs(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    persist({ ...prefs, ...patch });
  };

  const toggleFollow = (item: FollowedItem) => {
    const exists = prefs.followedItems.some((f) => f.id === item.id);
    const nextFollowed = exists
      ? prefs.followedItems.filter((f) => f.id !== item.id)
      : [...prefs.followedItems, item];
    persist({ ...prefs, followedItems: nextFollowed });
  };

  const isFollowed = (id: string) => prefs.followedItems.some((f) => f.id === id);

  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolveTheme(prefs.theme));

  // Apply immediately on preference change; when 'system', also follow live
  // OS theme changes (e.g. sunset auto-dark-mode) without a reload.
  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(prefs.theme);
      setResolvedTheme(next);
      applyResolvedTheme(next);
    };
    apply();
    if (prefs.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);

  const setTheme = (theme: ThemePreference) => updatePreferences({ theme });

  return (
    <PreferencesContext.Provider value={{ ...prefs, updatePreferences, toggleFollow, isFollowed, resolvedTheme, setTheme }}>
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
