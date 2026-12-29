import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { findStarAvatar } from '../../lib/starAvatars.js';

interface PlayerAvatarProps {
  name: string;
  photoUrl?: string | null;
  avatarIconId?: string | null;
  jerseyNumber?: number | null;
  isVerified?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'emerald' | 'amber' | 'cyan' | 'slate';
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const TONE_MAP = {
  emerald: 'from-emerald-500/30 to-teal-700/40 border-emerald-400/40 text-emerald-200',
  amber: 'from-amber-500/30 to-orange-700/40 border-amber-400/40 text-amber-200',
  cyan: 'from-cyan-500/30 to-blue-700/40 border-cyan-400/40 text-cyan-200',
  slate: 'from-slate-700/70 to-slate-900 border-slate-600/60 text-slate-200',
};

function getInitials(name: string): string {
  const parts = String(name || 'P').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  name,
  photoUrl,
  avatarIconId,
  jerseyNumber,
  isVerified,
  size = 'sm',
  tone = 'emerald',
}) => {
  const starIcon = avatarIconId ? findStarAvatar(avatarIconId) : null;
  const resolvedSrc = photoUrl || starIcon?.url || null;
  return (
    <div className={`relative shrink-0 ${SIZE_MAP[size]}`}>
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={name}
          className="w-full h-full rounded-full object-cover border border-slate-700 shadow-sm bg-slate-900" loading="lazy" decoding="async" />
      ) : (
        <div
          className={`w-full h-full rounded-full bg-gradient-to-br ${TONE_MAP[tone]} border flex items-center justify-center font-black shadow-inner`}
        >
          {getInitials(name)}
        </div>
      )}

      {jerseyNumber !== undefined && jerseyNumber !== null && size !== 'xs' && (
        <span className="absolute -bottom-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-slate-950 border border-slate-700 text-xs font-black text-amber-300 flex items-center justify-center tabular-nums shadow">
          {jerseyNumber}
        </span>
      )}

      {isVerified && (
        <span
          title="Verified Athlete Profile"
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-500 text-white flex items-center justify-center shadow"
        >
          <ShieldCheck className="w-2.5 h-2.5" />
        </span>
      )}
    </div>
  );
};
