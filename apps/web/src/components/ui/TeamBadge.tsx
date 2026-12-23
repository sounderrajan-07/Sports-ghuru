import React, { useState } from 'react';

export interface ResolvedTeamLogo {
  mode: 'image' | 'initials';
  imageUrl?: string | null;
  initials: string;
  bgColor: string;
  accentColor: string;
}

const PALETTE = [
  { bg: '#064E3B', accent: '#A3E635' },
  { bg: '#1E3A8A', accent: '#38BDF8' },
  { bg: '#7C2D12', accent: '#FBBF24' },
  { bg: '#4C1D95', accent: '#C084FC' },
  { bg: '#831843', accent: '#F472B6' },
  { bg: '#134E4A', accent: '#2DD4BF' },
];

export function getTeamInitials(name?: string | null, shortCode?: string | null): string {
  const cleanShort = String(shortCode || '').trim();
  if (cleanShort) return cleanShort.slice(0, 3).toUpperCase();
  const words = String(name || 'TM')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  }
  return (words[0] || 'TM').slice(0, 2).toUpperCase();
}

export function pickTeamColors(name?: string | null, themeColor?: string | null): { bgColor: string; accentColor: string } {
  const validHex = themeColor && /^#[0-9a-f]{3,8}$/i.test(themeColor.trim()) ? themeColor.trim() : null;
  let hash = 0;
  const s = String(name || 'Team');
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  const picked = PALETTE[hash % PALETTE.length];
  return {
    bgColor: validHex || picked.bg,
    accentColor: picked.accent,
  };
}

/**
 * Single logo-resolution rule used across cards, match header, brackets,
 * standings, stats, posters, and notifications:
 *   uploaded logoUrl -> AI/generated logoConfig -> deterministic initials badge.
 */
export function resolveTeamLogo(params: {
  name?: string | null;
  shortCode?: string | null;
  logoUrl?: string | null;
  aiLogoUrl?: string | null;
  themeColor?: string | null;
}): ResolvedTeamLogo {
  const initials = getTeamInitials(params.name, params.shortCode);
  const { bgColor, accentColor } = pickTeamColors(params.name, params.themeColor);
  const candidate = String(params.logoUrl || params.aiLogoUrl || '').trim();
  if (candidate) {
    return { mode: 'image', imageUrl: candidate, initials, bgColor, accentColor };
  }
  return { mode: 'initials', imageUrl: null, initials, bgColor, accentColor };
}

interface TeamBadgeProps {
  name: string;
  shortCode?: string | null;
  logoUrl?: string | null;
  aiLogoUrl?: string | null;
  themeColor?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamBadgeProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px] rounded-md',
  sm: 'w-7 h-7 text-[11px] rounded-lg',
  md: 'w-9 h-9 text-xs rounded-lg',
  lg: 'w-12 h-12 text-sm rounded-xl',
  xl: 'w-14 h-14 text-base rounded-2xl',
};

export const TeamBadge: React.FC<TeamBadgeProps> = ({
  name,
  shortCode,
  logoUrl,
  aiLogoUrl,
  themeColor,
  size = 'md',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveTeamLogo({ name, shortCode, logoUrl, aiLogoUrl, themeColor });
  const sizeCls = SIZE_CLASSES[size];

  if (resolved.mode === 'image' && resolved.imageUrl && !imgFailed) {
    return (
      <img
        src={resolved.imageUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        loading="lazy"
        decoding="async"
        className={`${sizeCls} object-contain border border-white/20 bg-slate-950/60 p-0.5 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeCls} flex items-center justify-center font-black tracking-tight shrink-0 border border-white/20 select-none ${className}`}
      style={{ backgroundColor: resolved.bgColor, color: '#ffffff' }}
      aria-label={`${name} badge`}
    >
      {resolved.initials}
    </div>
  );
};
