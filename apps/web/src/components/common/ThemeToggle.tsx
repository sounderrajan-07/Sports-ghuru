import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { usePreferences, type ThemePreference } from '../../context/PreferencesContext.js';

const NEXT: Record<ThemePreference, ThemePreference> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/**
 * Cycles theme preference: System (follows OS) → Light → Dark → System.
 * The icon shows the *preference* (Monitor = following the OS), and the
 * label names the currently resolved appearance.
 */
export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, resolvedTheme, setTheme } = usePreferences();
  const label = `Theme: ${theme} (currently ${resolvedTheme}). Activate to change theme.`;
  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT[theme])}
      aria-label={label}
      title={label}
      className={`touch-target flex items-center justify-center rounded-xl border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors shrink-0 ${className}`}
    >
      {theme === 'system' ? (
        <Monitor className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
      ) : resolvedTheme === 'light' ? (
        <Sun className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
      )}
    </button>
  );
};
