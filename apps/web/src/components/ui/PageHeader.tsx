import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

interface PageHeaderProps {
  kicker?: string;
  kickerIcon?: React.ReactNode;
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  kickerIcon,
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  actions,
}) => {
  return (
    <section className="sg-hero-gradient border-b border-slate-800/80 py-6 sm:py-9">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
        {backTo && (
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-[14px] font-bold text-slate-300 hover:text-white transition-colors min-h-[44px]"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </Link>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            {kicker && (
              <div className="inline-flex items-center gap-2 text-emerald-400 text-[13px] font-extrabold uppercase tracking-wider mb-1">
                {kickerIcon}
                <span>{kicker}</span>
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">{title}</h1>
            {subtitle && <p className="mt-1.5 text-slate-300 text-[15px] max-w-2xl leading-relaxed">{subtitle}</p>}
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
        </div>
      </div>
    </section>
  );
};
