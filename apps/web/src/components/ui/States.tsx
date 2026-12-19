import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="sg-card p-8 flex flex-col items-center justify-center text-center">
    <Loader2 className="w-7 h-7 text-[#10b981] animate-spin mb-3" />
    <p className="sg-body font-semibold" style={{ color: 'var(--muted)' }}>
      {label}
    </p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="sg-card p-8 flex flex-col items-center justify-center text-center">
    <div
      className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
      style={{ background: 'var(--sg-chip-bg)', color: 'var(--muted)' }}
    >
      <Inbox className="w-6 h-6" />
    </div>
    <h3 className="sg-title-section">{title}</h3>
    <p className="sg-helper mt-1.5 max-w-md">{description}</p>
    {action && <div className="mt-4 w-full sm:w-auto">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="sg-card p-6 flex flex-col items-center text-center border-rose-500/35">
    <AlertTriangle className="w-6 h-6 text-[#ef4444] mb-2" />
    <p className="sg-body font-bold text-[#ef4444]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 min-h-[44px] px-4 rounded-xl text-[14px] font-bold bg-rose-500/15 text-[#ef4444]"
      >
        Retry
      </button>
    )}
  </div>
);

export const ConfirmationDialog: React.FC<{
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ isOpen, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-sm w-full sg-card p-6 space-y-4 shadow-2xl">
        <h3 className="sg-title-section">{title}</h3>
        <p className="sg-body" style={{ color: 'var(--muted)' }}>
          {message}
        </p>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="sg-btn-secondary w-full sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[52px] sm:min-h-[44px] px-5 rounded-xl text-[15px] font-extrabold w-full sm:w-auto ${
              danger
                ? 'bg-[#ef4444] hover:bg-rose-600 text-white'
                : 'bg-[#047857] hover:bg-[#064E3B] text-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
