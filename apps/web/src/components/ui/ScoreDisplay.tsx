import React from 'react';

interface ScoreDisplayProps {
  team1Name: string;
  team1Score: string;
  team1Sub?: string;
  team2Name: string;
  team2Score: string;
  team2Sub?: string;
  compact?: boolean;
}

export const ScoreDisplay: React.FC<ScoreDisplayProps> = ({
  team1Name,
  team1Score,
  team1Sub,
  team2Name,
  team2Score,
  team2Sub,
  compact = false,
}) => {
  return (
    <div className={`sg-card ${compact ? 'space-y-3' : 'space-y-4'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[16px] sm:text-[18px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
            {team1Name}
          </div>
          {team1Sub && <div className="sg-helper truncate">{team1Sub}</div>}
        </div>
        <div
          className={`${compact ? 'text-[28px]' : 'text-[32px] sm:text-[36px]'} font-extrabold text-[#10b981] score-hero shrink-0`}
        >
          {team1Score || '—'}
        </div>
      </div>

      <div className="h-px w-full" style={{ background: 'var(--border)' }} />

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[16px] sm:text-[18px] font-semibold truncate" style={{ color: 'var(--ink)' }}>
            {team2Name}
          </div>
          {team2Sub && <div className="sg-helper truncate">{team2Sub}</div>}
        </div>
        <div
          className={`${compact ? 'text-[28px]' : 'text-[32px] sm:text-[36px]'} font-extrabold score-hero shrink-0`}
          style={{ color: 'var(--ink)' }}
        >
          {team2Score || '—'}
        </div>
      </div>
    </div>
  );
};
