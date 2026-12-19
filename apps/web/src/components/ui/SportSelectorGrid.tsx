import React from 'react';
import { SCORING_SPORTS } from '@sports-ghuru/shared';

export const SPORT_META_DISPLAY: Record<
  string,
  { emoji: string; label: string; tagline: string; formats: string; accentClass: string }
> = {
  Cricket: {
    emoji: '🏏',
    label: 'Cricket',
    tagline: 'Ball-by-ball, Wagon Wheel & DLS',
    formats: 'T10 • T20 • ODI • Test',
    accentClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
  Football: {
    emoji: '⚽',
    label: 'Football',
    tagline: 'Halves, Cards, GK & Subs',
    formats: '11v11 • 9v9 • 7v7 • Futsal',
    accentClass: 'border-blue-500/40 bg-blue-500/10 text-blue-300',
  },
  Basketball: {
    emoji: '🏀',
    label: 'Basketball',
    tagline: 'Quarters, Shot Clock & Fouls',
    formats: '5v5 FIBA • NBA • 3x3',
    accentClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  },
  Volleyball: {
    emoji: '🏐',
    label: 'Volleyball',
    tagline: '6-Zone Rotation & Libero',
    formats: '6v6 Indoor • 4v4 • Beach',
    accentClass: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  },
  Kabaddi: {
    emoji: '🤼',
    label: 'Kabaddi',
    tagline: 'Raids, Super Tackles & All-Out',
    formats: '7v7 Mat • Weight Cats',
    accentClass: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
  },
  Badminton: {
    emoji: '🏸',
    label: 'Badminton',
    tagline: 'BWF Service Court & Rallies',
    formats: 'Singles • Doubles • Mixed',
    accentClass: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
  },
  Tennis: {
    emoji: '🎾',
    label: 'Tennis',
    tagline: 'ITF Sets, Deuce & Tiebreak',
    formats: 'BO3 • BO5 • Fast4 • No-Ad',
    accentClass: 'border-lime-500/40 bg-lime-500/10 text-lime-300',
  },
};

interface SportSelectorGridProps {
  selectedSport: string;
  onSelect: (sport: string) => void;
  includeAll?: boolean;
  variant?: 'pills' | 'cards';
  counts?: Record<string, { live?: number; upcoming?: number }>;
}

export const SportSelectorGrid: React.FC<SportSelectorGridProps> = ({
  selectedSport,
  onSelect,
  includeAll = false,
  variant = 'pills',
  counts,
}) => {
  const sports = includeAll ? ['ALL', ...SCORING_SPORTS] : [...SCORING_SPORTS];

  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {SCORING_SPORTS.map((sp) => {
          const meta = SPORT_META_DISPLAY[sp];
          const active = selectedSport === sp;
          const stat = counts?.[sp];
          return (
            <button
              key={sp}
              type="button"
              onClick={() => onSelect(sp)}
              className={`text-left p-4 rounded-2xl border transition-all touch-target flex flex-col justify-between gap-2 ${
                active
                  ? 'bg-blue-600/20 border-blue-500 shadow-lg shadow-blue-600/15'
                  : 'bg-brand-card border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-2xl" aria-hidden="true">
                  {meta.emoji}
                </span>
                {stat && (
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {Number(stat.live || 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/35">
                        {stat.live} Live
                      </span>
                    )}
                    {Number(stat.upcoming || 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30">
                        {stat.upcoming} Soon
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div>
                <div className="text-sm font-black text-white">{meta.label}</div>
                <div className="text-xs text-slate-400 mt-0.5">{meta.formats}</div>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Select Sport">
      {sports.map((sp) => {
        const meta = SPORT_META_DISPLAY[sp];
        const active = selectedSport === sp;
        return (
          <button
            key={sp}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(sp)}
            className={`px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold whitespace-nowrap border flex items-center gap-1.5 transition-colors shrink-0 ${
              active
                ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                : 'bg-brand-card text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
            }`}
          >
            {meta ? <span aria-hidden="true">{meta.emoji}</span> : null}
            <span>{sp === 'ALL' ? 'All Sports' : sp}</span>
          </button>
        );
      })}
    </div>
  );
};
