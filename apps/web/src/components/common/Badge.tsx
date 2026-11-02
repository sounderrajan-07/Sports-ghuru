import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'verified' | 'sport' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', className = '' }) => {
  const variantStyles = {
    verified: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold',
    sport: 'bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold',
    success: 'bg-green-500/10 text-green-400 border border-green-500/20 font-semibold',
    warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20 font-semibold',
    danger: 'bg-red-500/10 text-red-400 border border-red-500/20 font-semibold',
    info: 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-semibold',
    neutral: 'bg-slate-800 text-slate-300 border border-slate-700 font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs transition-colors ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

