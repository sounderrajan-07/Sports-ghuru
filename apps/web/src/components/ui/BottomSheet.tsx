import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-xl',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`animate-modal-spring w-full ${maxWidthClass} bg-brand-card border border-slate-700/80 rounded-t-3xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]`}
      >
        {/* Mobile grab handle */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center bg-brand-navy shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-600/80" />
        </div>

        <div className="px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-white truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="touch-target flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* min-h-0 lets this region actually shrink/scroll instead of pushing
            the header above the viewport when content is tall. */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 bg-brand-navy border-t border-slate-800 safe-bottom-bar shrink-0">{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
};
