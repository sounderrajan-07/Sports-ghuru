import React from 'react';
import { Trophy, ShieldCheck, BadgeCheck, Flag } from 'lucide-react';

export type TrustLevelKey = 'TOURNAMENT_VERIFIED' | 'ACADEMY_VERIFIED' | 'OFFICIAL_SCORED' | 'SELF_SCORED';

export interface AthleteTrustSummaryLike {
  highestLevel?: TrustLevelKey | null;
  highestLabel?: string | null;
  highestLabelTa?: string | null;
  counts?: Record<string, number>;
  verifiedMatches?: number;
  totalMatches?: number;
  verifiedShare?: number;
}

const LEVEL_STYLE: Record<
  TrustLevelKey,
  { label: string; labelTa: string; classes: string; title: string }
> = {
  TOURNAMENT_VERIFIED: {
    label: 'Tournament Verified',
    labelTa: 'போட்டி உறுதி',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/50',
    title: 'Verified result from an organised tournament fixture.',
  },
  ACADEMY_VERIFIED: {
    label: 'Academy Verified',
    labelTa: 'அகாடமி உறுதி',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50',
    title: 'Verified result from an academy-run match.',
  },
  OFFICIAL_SCORED: {
    label: 'Official Scored',
    labelTa: 'அதிகாரி பதிவு',
    classes: 'bg-sky-500/15 text-sky-300 border-sky-500/50',
    title: 'Scored or verified by an assigned scorer/official.',
  },
  SELF_SCORED: {
    label: 'Self-Scored',
    labelTa: 'சுய பதிவு',
    classes: 'bg-slate-500/15 text-slate-300 border-slate-500/40',
    title: 'Recorded by participants; not independently verified yet.',
  },
};

function LevelIcon({ level }: { level: TrustLevelKey }) {
  const cls = 'w-3 h-3 shrink-0';
  switch (level) {
    case 'TOURNAMENT_VERIFIED':
      return <Trophy className={cls} />;
    case 'ACADEMY_VERIFIED':
      return <ShieldCheck className={cls} />;
    case 'OFFICIAL_SCORED':
      return <BadgeCheck className={cls} />;
    default:
      return <Flag className={cls} />;
  }
}

/**
 * Verified Stats trust badge — headline trust signal shared by profiles,
 * directory cards, leaderboards, compare views and share cards.
 * "Stats parents, coaches and scouts can trust."
 */
export const TrustBadge: React.FC<{
  trust?: AthleteTrustSummaryLike | null;
  compact?: boolean;
  lang?: 'en' | 'ta';
}> = ({ trust, compact = false, lang = 'en' }) => {
  if (!trust || !trust.highestLevel) {
    if (compact) return null;
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold uppercase tracking-wide"
        title="No completed matches recorded on Sports Ghuru yet."
      >
        <Flag className="w-3 h-3" />
        {lang === 'ta' ? 'பதிவான போட்டிகள் இல்லை' : 'No recorded matches'}
      </span>
    );
  }

  const style = LEVEL_STYLE[trust.highestLevel];
  const label = lang === 'ta' ? style.labelTa : trust.highestLabel || style.label;
  const detail =
    lang === 'ta'
      ? `${trust.verifiedMatches || 0}/${trust.totalMatches || 0} சரிபார்க்கப்பட்டவை`
      : `${trust.verifiedMatches || 0} of ${trust.totalMatches || 0} verified`;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wide ${style.classes}`}
      title={`${style.title} ${detail}`}
    >
      <LevelIcon level={trust.highestLevel} />
      {label}
      {!compact && <span className="opacity-70 font-bold">· {detail}</span>}
    </span>
  );
};
