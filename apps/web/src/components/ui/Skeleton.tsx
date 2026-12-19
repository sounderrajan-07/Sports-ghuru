import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded-xl bg-slate-500/15 ${className}`} aria-hidden="true" />
);

export const MatchCardSkeleton: React.FC = () => (
  <div className="sg-card space-y-3">
    <div className="flex items-center justify-between">
      <Skeleton className="h-5 w-24" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
    <Skeleton className="h-12 w-full rounded-xl" />
    <Skeleton className="h-12 w-full rounded-xl" />
    <Skeleton className="h-4 w-2/3" />
  </div>
);

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <MatchCardSkeleton key={i} />
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="sg-card space-y-3">
    <Skeleton className="h-6 w-48" />
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} className="h-10 w-full rounded-xl" />
    ))}
  </div>
);

export const ProfileHeaderSkeleton: React.FC = () => (
  <div className="sg-card p-6 flex flex-col sm:flex-row items-center gap-4">
    <Skeleton className="w-20 h-20 rounded-full shrink-0" />
    <div className="space-y-2.5 flex-1 w-full">
      <Skeleton className="h-6 w-52" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
    </div>
  </div>
);
