import React from 'react';
import { Link } from 'react-router-dom';

interface MobileStickyCTAProps {
  primaryLabel: string;
  onPrimary?: () => void;
  primaryTo?: string;
  secondaryLabel?: string;
  secondaryTo?: string;
  secondaryText?: string;
}

/**
 * Contextual sticky CTA for phones/tablets (<lg), pinned above
 * MobileBottomNav. Keeps the page's primary action (e.g. Book Free Trial)
 * one tap away instead of buried below long mobile scroll.
 */
export const MobileStickyCTA: React.FC<MobileStickyCTAProps> = ({
  primaryLabel,
  onPrimary,
  primaryTo,
  secondaryLabel,
  secondaryTo,
  secondaryText,
}) => (
  <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] bg-gradient-to-t from-[#060B19] via-[#060B19]/95 to-transparent pointer-events-none">
    <div className="flex items-center gap-3 max-w-7xl mx-auto pointer-events-auto">
      {secondaryText && <span className="text-xs font-bold text-slate-200 shrink-0 hidden min-[380px]:block">{secondaryText}</span>}
      {secondaryLabel && secondaryTo && (
        <Link
          to={secondaryTo}
          className="touch-target flex-1 inline-flex items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-100 px-4"
        >
          {secondaryLabel}
        </Link>
      )}
      {primaryTo ? (
        <Link
          to={primaryTo}
          className="touch-target flex-[2] inline-flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950 text-sm font-black px-4 shadow-lg shadow-emerald-500/25"
        >
          {primaryLabel}
        </Link>
      ) : (
        <button
          type="button"
          onClick={onPrimary}
          className="touch-target flex-[2] inline-flex items-center justify-center rounded-xl bg-emerald-500 text-slate-950 text-sm font-black px-4 shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition-transform"
        >
          {primaryLabel}
        </button>
      )}
    </div>
  </div>
);
