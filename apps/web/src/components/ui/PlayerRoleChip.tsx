import React from 'react';
import { Award, CheckCircle2, Crown, Shield, ShieldAlert, ShieldCheck, Users } from 'lucide-react';

export type PlayerChipKind =
  | 'CAPTAIN'
  | 'VICE_CAPTAIN'
  | 'WICKETKEEPER'
  | 'GOALKEEPER'
  | 'LIBERO'
  | 'STARTING'
  | 'SUBSTITUTE'
  | 'DISMISSED'
  | 'INELIGIBLE'
  | 'VERIFIED';

const CHIP_CONFIG: Record<
  PlayerChipKind,
  { label: string; classes: string; Icon: React.FC<{ className?: string }> }
> = {
  CAPTAIN: {
    label: 'C',
    classes: 'bg-amber-400 text-slate-950 border-amber-300',
    Icon: Crown,
  },
  VICE_CAPTAIN: {
    label: 'VC',
    classes: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    Icon: Award,
  },
  WICKETKEEPER: {
    label: 'WK',
    classes: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    Icon: Shield,
  },
  GOALKEEPER: {
    label: 'GK',
    classes: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    Icon: Shield,
  },
  LIBERO: {
    label: 'L',
    classes: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    Icon: Shield,
  },
  STARTING: {
    label: 'STARTER',
    classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    Icon: CheckCircle2,
  },
  SUBSTITUTE: {
    label: 'BENCH',
    classes: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
    Icon: Users,
  },
  DISMISSED: {
    label: 'OUT',
    classes: 'bg-red-500/20 text-red-300 border-red-500/40',
    Icon: ShieldAlert,
  },
  INELIGIBLE: {
    label: 'UNAVAILABLE',
    classes: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    Icon: ShieldAlert,
  },
  VERIFIED: {
    label: 'VERIFIED',
    classes: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    Icon: ShieldCheck,
  },
};

export const PlayerRoleChip: React.FC<{ kind: PlayerChipKind; customLabel?: string }> = ({
  kind,
  customLabel,
}) => {
  const cfg = CHIP_CONFIG[kind];
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-black leading-none ${cfg.classes}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{customLabel || cfg.label}</span>
    </span>
  );
};
