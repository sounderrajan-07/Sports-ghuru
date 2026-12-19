import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'verified' | 'sport' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'neutral', className = '' }) => {
  const variantStyles = {
    verified: 'sg-chip-neutral font-bold sg-primary-text',
    sport: 'sg-badge-sport font-semibold',
    success: 'sg-chip-neutral font-semibold sg-primary-text',
    warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/30 font-semibold',
    danger: 'bg-red-500/10 text-red-500 border border-red-500/35 font-semibold',
    info: 'sg-chip-outline font-semibold',
    neutral: 'sg-chip-neutral font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs transition-colors ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

