import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { BottomSheet } from './BottomSheet.js';

interface FilterDrawerProps {
  title?: string;
  activeCount?: number;
  onReset?: () => void;
  children: React.ReactNode;
}

export const FilterDrawer: React.FC<FilterDrawerProps> = ({
  title = 'Filter Options',
  activeCount = 0,
  onReset,
  children,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="touch-target px-3.5 py-2 rounded-xl bg-brand-card hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-2 transition-colors"
      >
        <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
        <span>Filters</span>
        {activeCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-xs font-black">
            {activeCount}
          </span>
        )}
      </button>

      <BottomSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        title={title}
        footer={
          <div className="flex items-center justify-between gap-3">
            {onReset ? (
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setOpen(false);
                }}
                className="touch-target px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold hover:text-white"
              >
                Reset All
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="touch-target px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black"
            >
              Apply Filters
            </button>
          </div>
        }
      >
        {children}
      </BottomSheet>
    </>
  );
};
