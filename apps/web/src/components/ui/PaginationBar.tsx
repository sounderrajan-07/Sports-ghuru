import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalPages,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="touch-target px-3.5 py-2 rounded-xl bg-brand-card border border-slate-800 text-xs font-bold text-slate-200 disabled:opacity-40 inline-flex items-center gap-1"
      >
        <ChevronLeft className="w-4 h-4" /> Previous
      </button>

      <span className="text-xs font-bold text-slate-400 tabular-nums">
        Page <strong className="text-white">{page}</strong> of <strong className="text-white">{totalPages}</strong>
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="touch-target px-3.5 py-2 rounded-xl bg-brand-card border border-slate-800 text-xs font-bold text-slate-200 disabled:opacity-40 inline-flex items-center gap-1"
      >
        Next <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
