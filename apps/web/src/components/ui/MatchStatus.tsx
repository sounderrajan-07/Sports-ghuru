import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { humanMatchStatus } from '@sports-ghuru/shared';

export type MatchStatusType = 'LIVE' | 'SCHEDULED' | 'UPCOMING' | 'COMPLETED' | 'ABANDONED' | 'CANCELLED' | 'PAUSED' | string;

export const MatchStatus: React.FC<{ status: MatchStatusType; isVerified?: boolean }> = ({ status, isVerified }) => {
  const s = (status || 'SCHEDULED').toUpperCase();
  const label = humanMatchStatus(s);

  const badge =
    s === 'LIVE' ? (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/40 text-[11px] font-bold" style={{ color: 'var(--live)' }}>
        <span className="sg-live-dot animate-pulse" aria-hidden="true" />
        {label}
      </span>
    ) : s === 'COMPLETED' || s === 'VERIFIED' ? (
      <span
        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
        style={{ background: 'var(--sg-completed-bg)', color: 'var(--sg-completed-text)', borderColor: 'var(--sg-completed-border)' }}
      >
        {label}
      </span>
    ) : s === 'ABANDONED' || s === 'CANCELLED' || s === 'NO_RESULT' ? (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full sg-chip-outline text-[11px] font-bold">
        {label}
      </span>
    ) : s === 'PAUSED' || s === 'INNINGS_BREAK' || s === 'RESULT_PENDING_APPROVAL' || s === 'PENDING_APPROVAL' || s === 'PENDING_VERIFICATION' ? (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-[11px] font-bold">
        {label}
      </span>
    ) : (
      <span
        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border"
        style={{ background: 'var(--sg-upcoming-bg)', color: 'var(--sg-upcoming-text)', borderColor: 'var(--sg-upcoming-border)' }}
      >
        {label}
      </span>
    );

  return (
    <div className="inline-flex items-center gap-1.5">
      {badge}
      {isVerified && (
        <span title="Official Verified Result" className="inline-flex items-center">
          <ShieldCheck className="w-4 h-4 text-[#10b981]" aria-label="Verified" />
        </span>
      )}
    </div>
  );
};
