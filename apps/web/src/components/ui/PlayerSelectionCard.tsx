import React from 'react';
import { PlayerAvatar } from './PlayerAvatar.js';
import { PlayerRoleChip } from './PlayerRoleChip.js';

interface PlayerSelectionCardProps {
  name: string;
  role?: string;
  photoUrl?: string | null;
  jerseyNumber?: number | null;
  isVerified?: boolean;
  isCaptain?: boolean;
  isViceCaptain?: boolean;
  isWicketkeeper?: boolean;
  isGoalkeeper?: boolean;
  isLibero?: boolean;
  statusLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  onSelect?: () => void;
  rightSlot?: React.ReactNode;
}

export const PlayerSelectionCard: React.FC<PlayerSelectionCardProps> = ({
  name,
  role,
  photoUrl,
  jerseyNumber,
  isVerified,
  isCaptain,
  isViceCaptain,
  isWicketkeeper,
  isGoalkeeper,
  isLibero,
  statusLabel,
  selected = false,
  disabled = false,
  disabledReason,
  onSelect,
  rightSlot,
}) => {
  return (
    <div
      role={onSelect && !disabled ? 'button' : undefined}
      tabIndex={onSelect && !disabled ? 0 : undefined}
      onClick={() => {
        if (!disabled && onSelect) onSelect();
      }}
      onKeyDown={(e) => {
        if (!disabled && onSelect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect();
        }
      }}
      title={disabledReason || name}
      className={`min-h-[56px] p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
        disabled
          ? 'bg-slate-950/60 border-slate-800/70 opacity-55 cursor-not-allowed'
          : selected
          ? 'bg-emerald-500/15 border-emerald-400 shadow-sm cursor-pointer'
          : onSelect
          ? 'bg-brand-card border-slate-800 hover:border-blue-500/60 cursor-pointer'
          : 'bg-brand-card border-slate-800'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <PlayerAvatar
          name={name}
          photoUrl={photoUrl}
          jerseyNumber={jerseyNumber}
          isVerified={isVerified}
          size="sm"
          tone={selected ? 'emerald' : 'slate'}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs sm:text-sm font-bold text-white truncate">{name}</span>
            {isCaptain && <PlayerRoleChip kind="CAPTAIN" />}
            {isViceCaptain && <PlayerRoleChip kind="VICE_CAPTAIN" />}
            {isWicketkeeper && <PlayerRoleChip kind="WICKETKEEPER" />}
            {isGoalkeeper && <PlayerRoleChip kind="GOALKEEPER" />}
            {isLibero && <PlayerRoleChip kind="LIBERO" />}
          </div>
          <div className="text-xs text-slate-400 truncate mt-0.5">
            {disabled && disabledReason ? disabledReason : role || statusLabel || 'Squad Member'}
          </div>
        </div>
      </div>

      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
};
