import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface ToastContextValue {
  showToast: (type: ToastType, title: string, description?: string, durationMs?: number) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, title: string, description?: string, durationMs = 3800) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        dismiss(id);
      }, durationMs);
    },
    [dismiss]
  );

  const value: ToastContextValue = {
    showToast,
    success: (t, d) => showToast('success', t, d),
    error: (t, d) => showToast('error', t, d, 5000),
    warning: (t, d) => showToast('warning', t, d, 4500),
    info: (t, d) => showToast('info', t, d),
  };

  const styles: Record<ToastType, { border: string; icon: React.ReactNode }> = {
    success: {
      border: 'border-emerald-500/45 bg-slate-900/95 text-emerald-100',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
    },
    error: {
      border: 'border-red-500/50 bg-slate-900/95 text-red-100',
      icon: <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />,
    },
    warning: {
      border: 'border-amber-500/50 bg-slate-900/95 text-amber-100',
      icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />,
    },
    info: {
      border: 'border-blue-500/45 bg-slate-900/95 text-blue-100',
      icon: <Info className="w-4 h-4 text-cyan-400 shrink-0" />,
    },
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 right-3 left-3 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto animate-modal-spring rounded-2xl border ${styles[t.type].border} px-4 py-3 shadow-2xl backdrop-blur-lg flex items-start gap-2.5`}
          >
            <div className="pt-0.5">{styles[t.type].icon}</div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-black text-white leading-snug">{t.title}</div>
              {t.description && <div className="text-xs text-slate-300 mt-0.5 leading-snug">{t.description}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
