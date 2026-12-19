import React from 'react';
import { EmptyState } from './States.js';
import { TableSkeleton } from './Skeleton.js';

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  sticky?: boolean;
  /** Hide on phones (<md) to avoid sideways scrolling; keep only vital columns. */
  hideOnMobile?: boolean;
  render: (row: T, index: number) => React.ReactNode;
}

interface DataTableProps<T> {
  title?: string;
  rightHeaderSlot?: React.ReactNode;
  columns: DataColumn<T>[];
  data: T[];
  rowKey?: (row: T, index: number) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function DataTable<T>({
  title,
  rightHeaderSlot,
  columns,
  data,
  rowKey,
  loading = false,
  emptyTitle = 'No data available',
  emptyDescription = 'Records will populate once events are recorded.',
}: DataTableProps<T>) {
  if (loading) return <TableSkeleton rows={5} />;

  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="bg-brand-card border border-slate-800 rounded-2xl overflow-hidden">
      {(title || rightHeaderSlot) && (
        <div className="px-4 sm:px-5 py-3.5 bg-brand-navy border-b border-slate-800 flex items-center justify-between gap-3">
          {title && <h3 className="text-sm sm:text-base font-black text-white">{title}</h3>}
          {rightHeaderSlot}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs sm:text-sm text-left border-collapse">
          <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.hideOnMobile ? 'hidden md:table-cell ' : ''}px-3.5 py-3 font-bold whitespace-nowrap ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                  } ${col.sticky ? 'sticky left-0 bg-brand-navy z-10 shadow-[2px_0_6px_rgba(0,0,0,0.3)]' : ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {data.map((row, idx) => (
              <tr key={rowKey ? rowKey(row, idx) : idx} className="hover:bg-slate-800/35 transition-colors">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`${col.hideOnMobile ? 'hidden md:table-cell ' : ''}px-3.5 py-3 tabular-nums whitespace-nowrap ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                    } ${col.sticky ? 'sticky left-0 bg-brand-card z-10 font-bold text-white shadow-[2px_0_6px_rgba(0,0,0,0.3)]' : 'text-slate-200'}`}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
