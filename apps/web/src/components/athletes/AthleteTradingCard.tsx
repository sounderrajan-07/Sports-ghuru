import React from 'react';
import { LEGEND_AVATARS, PROFILE_THEMES } from '@sports-ghuru/shared';
import { Award, Flame, MapPin, ShieldCheck, Sparkles, Trophy, Zap } from 'lucide-react';
import { findStarAvatar } from '../../lib/starAvatars.js';

export interface AthleteTradingCardProps {
  displayName?: string;
  photoUrl?: string;
  avatarPreset?: string;
  profileTheme?: string;
  jerseyNumber?: string | number;
  playerRegion?: string;
  city?: string;
  locality?: string;
  ageCategory?: string;
  careerStatus?: string;
  dominantSide?: string;
  fitnessLevel?: string;
  playingMotto?: string;
  interestedSports?: string[];
  primarySport?: string;
  primaryRole?: string;
  coachName?: string;
  isVerified?: boolean;
  completenessScore?: number;
  headlineStats?: Array<{ label: string; value: string | number }>;
  className?: string;
}

export function getProfileTheme(themeId?: string) {
  return PROFILE_THEMES.find((t) => t.id === themeId) || PROFILE_THEMES[0];
}

export function getLegendAvatar(avatarId?: string) {
  const star = findStarAvatar(avatarId);
  if (star) {
    return {
      id: star.id,
      name: star.name,
      sport: star.sport,
      jersey: star.jersey || '07',
      nickname: star.roleTeam.split('•')[0]?.trim() || star.sport,
      badge: star.sport.split(' ')[0].toUpperCase(),
      emoji: '',
      gradientCss: `linear-gradient(135deg, ${star.primaryColor || '#2563eb'}, ${star.secondaryColor || '#10b981'})`,
      imageUrl: star.url,
    };
  }
  return LEGEND_AVATARS.find((a) => a.id === avatarId) || null;
}

export const AthleteTradingCard: React.FC<AthleteTradingCardProps> = ({
  displayName = 'Your Athlete Name',
  photoUrl,
  avatarPreset,
  profileTheme,
  jerseyNumber,
  playerRegion,
  city = 'Chennai',
  locality,
  ageCategory = 'Open',
  careerStatus = 'Active Competitor',
  dominantSide,
  fitnessLevel,
  playingMotto,
  interestedSports = [],
  primarySport,
  primaryRole,
  coachName,
  isVerified = false,
  completenessScore,
  headlineStats,
  className = '',
}) => {
  const theme = getProfileTheme(profileTheme);
  const legend = getLegendAvatar(avatarPreset);
  const displayJersey = String(jerseyNumber ?? '').trim() || (legend ? String(legend.jersey) : '07');
  const locationText = [locality, city, playerRegion].filter(Boolean).join(' • ');

  return (
    <div
      style={{
        background: theme.cardCss,
        borderColor: theme.borderHex,
        boxShadow: `0 20px 50px -12px ${theme.borderHex}40`,
      }}
      className={`sg-on-dark relative overflow-hidden rounded-3xl border-2 p-6 text-white transition-all duration-300 ${className}`}
    >
      {/* Decorative Ambient Glow & Diagonal Pattern */}
      <div
        className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-25"
        style={{ background: theme.accentHex }}
      />
      <div className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-black/40 blur-3xl" />

      {/* Top Header: Brand + Jersey Number */}
      <div className="relative z-10 flex items-start justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border"
              style={{
                backgroundColor: `${theme.borderHex}28`,
                borderColor: `${theme.borderHex}80`,
                color: theme.accentHex,
              }}
            >
              <Sparkles className="w-3 h-3" />
              {theme.name}
            </span>
            {isVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <ShieldCheck className="w-3 h-3" />
                Verified
              </span>
            )}
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-300/80 mt-2">
            Sports Ghuru Player Pass
          </p>
        </div>

        <div className="text-right">
          <div
            className="text-4xl font-black tracking-tighter leading-none"
            style={{ color: theme.accentHex }}
          >
            #{displayJersey}
          </div>
          <div className="text-xs uppercase tracking-widest text-slate-300/70 font-semibold mt-0.5">
            Jersey
          </div>
        </div>
      </div>

      {/* Center: Portrait or Custom SVG Sport Legend Crest */}
      <div className="relative z-10 flex items-center gap-4 mb-5">
        <div className="relative shrink-0">
          {photoUrl || (legend as any)?.imageUrl ? (
            <img
              src={photoUrl || (legend as any).imageUrl}
              alt={displayName}
              style={{ borderColor: theme.borderHex }}
              className="w-24 h-24 rounded-2xl object-cover border-2 shadow-xl bg-slate-900" loading="lazy" decoding="async" />
          ) : legend ? (
            <div
              style={{ background: legend.gradientCss }}
              className="w-24 h-24 rounded-2xl border-2 border-white/40 shadow-xl flex flex-col items-center justify-center p-2 text-center relative overflow-hidden"
            >
              {/* Subtle Crest Rings */}
              <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
              >
                <circle cx="50" cy="50" r="42" fill="none" stroke="white" strokeWidth="2" strokeDasharray="6 4" />
                <path d="M50 8 L88 26 L80 74 L50 92 L20 74 L12 26 Z" fill="none" stroke="white" strokeWidth="2" />
              </svg>
              <span className="text-2xl leading-none drop-shadow mb-0.5">{legend.emoji}</span>
              <span className="text-lg font-black leading-none text-white drop-shadow">
                #{legend.jersey}
              </span>
              <span className="text-xs font-extrabold uppercase tracking-wider text-white/95 mt-0.5 leading-tight">
                {legend.badge}
              </span>
            </div>
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-slate-900/80 border-2 border-white/20 flex flex-col items-center justify-center text-slate-400">
              <Trophy className="w-8 h-8 mb-1 opacity-70" />
              <span className="text-xs font-bold uppercase">Athlete</span>
            </div>
          )}

          {legend && (
            <div
              title={`Inspired by ${legend.name} (${legend.nickname})`}
              className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-slate-950/95 border border-white/25 text-xs font-bold text-amber-300 shadow-lg flex items-center gap-1"
            >
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              {legend.nickname}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-black tracking-tight text-white truncate">
            {displayName || 'Your Athlete Name'}
          </h3>
          <p
            className="text-xs font-bold uppercase tracking-wider mt-0.5"
            style={{ color: theme.accentHex }}
          >
            {primarySport ? `${primarySport}${primaryRole ? ` • ${primaryRole}` : ''}` : careerStatus}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-slate-200/85 mt-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0 opacity-80" />
            <span className="truncate">{locationText || 'Region not set'}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <span className="px-2 py-0.5 rounded-md bg-black/35 border border-white/15 text-xs font-semibold text-slate-200">
              {ageCategory}
            </span>
            {dominantSide && (
              <span className="px-2 py-0.5 rounded-md bg-black/35 border border-white/15 text-xs font-semibold text-slate-200">
                {dominantSide}
              </span>
            )}
            {fitnessLevel && (
              <span className="px-2 py-0.5 rounded-md bg-black/35 border border-white/15 text-xs font-semibold text-emerald-300">
                {fitnessLevel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Motto */}
      {playingMotto && (
        <div className="relative z-10 mb-4 px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 italic text-xs text-slate-100/90">
          &ldquo;{playingMotto}&rdquo;
        </div>
      )}

      {/* Sports Interested */}
      {interestedSports.length > 0 && (
        <div className="relative z-10 mb-4">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-300/80 mb-1.5">
            Sports Interested
          </p>
          <div className="flex flex-wrap gap-1.5">
            {interestedSports.slice(0, 6).map((sport) => (
              <span
                key={sport}
                className="px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: `${theme.borderHex}22`,
                  borderColor: `${theme.borderHex}66`,
                  color: '#f8fafc',
                }}
              >
                {sport}
              </span>
            ))}
            {interestedSports.length > 6 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-black/35 text-slate-300">
                +{interestedSports.length - 6} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Headline Stats or Completeness Bar */}
      {headlineStats && headlineStats.length > 0 ? (
        <div className="relative z-10 grid grid-cols-3 gap-2 pt-3 border-t border-white/15">
          {headlineStats.slice(0, 3).map((stat) => (
            <div key={stat.label} className="bg-black/30 rounded-xl p-2 text-center border border-white/10">
              <div className="text-sm font-black text-white">{stat.value}</div>
              <div className="text-xs uppercase tracking-wider text-slate-300/75 font-semibold">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      ) : typeof completenessScore === 'number' ? (
        <div className="relative z-10 pt-3 border-t border-white/15">
          <div className="flex items-center justify-between text-xs font-bold mb-1">
            <span className="flex items-center gap-1 text-slate-200">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Profile Power
            </span>
            <span style={{ color: theme.accentHex }}>{completenessScore}%</span>
          </div>
          <div className="h-2 rounded-full bg-black/40 overflow-hidden border border-white/10">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.max(5, completenessScore))}%`,
                background: `linear-gradient(90deg, ${theme.borderHex}, ${theme.accentHex})`,
              }}
            />
          </div>
        </div>
      ) : null}

      {/* Footer: Coach / Legend Inspiration */}
      {(coachName || legend) && (
        <div className="relative z-10 mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs text-slate-200/85">
          <span className="truncate">
            {coachName ? `Coach/Academy: ${coachName}` : ''}
          </span>
          {legend && (
            <span className="flex items-center gap-1 font-semibold text-amber-300 shrink-0">
              <Award className="w-3 h-3" />
              Idol: {legend.name}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
