import React from 'react';
import { Modal } from './Modal.js';
import { usePreferences } from '../../context/PreferencesContext.js';
import { CHENNAI_LOCALITIES, SCORING_SPORTS } from '@sports-ghuru/shared';
import { Check, MapPin, Globe, Trophy, Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '../../context/PreferencesContext.js';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const SPORT_CHOICES = [...SCORING_SPORTS, 'Silambam', 'Athletics', 'Boxing', 'Hockey', 'Chess'];

export const PersonalizeModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { preferredLocality, preferredSports, language, theme, resolvedTheme, updatePreferences } = usePreferences();

  const themeOptions: Array<{ id: ThemePreference; label: string; icon: React.ReactNode }> = [
    { id: 'system', label: `System (${resolvedTheme})`, icon: <Monitor className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'light', label: 'Light', icon: <Sun className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'dark', label: 'Dark', icon: <Moon className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  const toggleSport = (sport: string) => {
    const exists = preferredSports.includes(sport);
    const next = exists
      ? preferredSports.filter((s) => s !== sport)
      : [...preferredSports, sport];
    updatePreferences({ preferredSports: next });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Personalize My Sports Feed">
      <div className="space-y-5 text-xs">
        <div>
          <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-2">
            <Sun className="w-4 h-4 text-amber-400" /> Theme / தோற்றம்
          </label>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
            {themeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={theme === opt.id}
                onClick={() => updatePreferences({ theme: opt.id })}
                className={`touch-target py-2.5 rounded-xl font-bold border inline-flex items-center justify-center gap-1.5 ${
                  theme === opt.id
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-slate-950 text-slate-300 border-slate-800'
                }`}
              >
                {opt.icon} {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-slate-400">
            “System” follows your device appearance automatically, including appearances that change during the day.
          </p>
        </div>

        <div>
          <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-2">
            <Globe className="w-4 h-4 text-blue-400" /> Language Preference / மொழி
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updatePreferences({ language: 'en' })}
              className={`py-2.5 rounded-xl font-bold border ${
                language === 'en'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ language: 'ta' })}
              className={`py-2.5 rounded-xl font-bold border ${
                language === 'ta'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-950 text-slate-300 border-slate-800'
              }`}
            >
              தமிழ் + English
            </button>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-2">
            <MapPin className="w-4 h-4 text-emerald-400" /> Preferred Chennai Area
          </label>
          <select
            value={preferredLocality}
            onChange={(e) => updatePreferences({ preferredLocality: e.target.value })}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white"
          >
            <option value="">All Chennai Areas</option>
            {CHENNAI_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="flex items-center gap-1.5 font-bold text-slate-300 mb-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Favourite Sports ({preferredSports.length} selected)
          </label>
          <div className="flex flex-wrap gap-2">
            {SPORT_CHOICES.map((sport) => {
              const active = preferredSports.includes(sport);
              return (
                <button
                  key={sport}
                  type="button"
                  onClick={() => toggleSport(sport)}
                  className={`px-3 py-1.5 rounded-xl font-bold border flex items-center gap-1 transition-colors ${
                    active
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {sport}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl"
        >
          Save & Apply Preferences
        </button>
      </div>
    </Modal>
  );
};
