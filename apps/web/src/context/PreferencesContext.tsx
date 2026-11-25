import React, { createContext, useContext, useState } from 'react';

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
}

interface PreferencesContextValue extends UserPreferences {
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  toggleFollow: (item: FollowedItem) => void;
  isFollowed: (id: string) => boolean;
}

const STORAGE_KEY = 'sports_ghuru_preferences_v1';

const DEFAULT_PREFS: UserPreferences = {
  preferredLocality: '',
  preferredSports: ['Cricket', 'Badminton'],
  language: 'en',
  followedItems: [],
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

  return (
    <PreferencesContext.Provider value={{ ...prefs, updatePreferences, toggleFollow, isFollowed }}>
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
