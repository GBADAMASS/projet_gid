import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
}

export function DataTable<T>({ columns, rows, rowKey, onRowClick, selectedKey, empty = 'Aucune donnée' }: {
  columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string;
  onRowClick?: (row: T) => void; selectedKey?: string; empty?: ReactNode;
}) {
  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead className="border-b border-line bg-surface">
          <tr>{columns.map((c) => <th key={c.key} className={cn('th', align(c.align), c.className)}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-ink-subtle">{empty}</td></tr>
          )}
          {rows.map((r) => {
            const k = rowKey(r);
            return (
              <tr key={k} onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn(onRowClick && 'cursor-pointer hover:bg-surface', selectedKey === k && 'bg-action-soft/60')}>
                {columns.map((c) => <td key={c.key} className={cn('td', align(c.align), c.className)}>{c.render(r)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
