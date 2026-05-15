'use client';

import { ReactNode } from 'react';

export type Column<T> = {
  header: string;
  accessor: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
};

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  empty = 'Sin registros',
}: {
  columns: Column<T>[];
  rows: T[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center text-sm text-zinc-500">
        {empty}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
      <table className="min-w-full text-sm">
        <thead className="bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-200 dark:border-zinc-800">
          <tr>
            {columns.map((c, i) => (
              <th
                key={i}
                className={`px-4 py-2.5 font-medium text-zinc-700 dark:text-zinc-300 text-${c.align ?? 'left'} ${c.className ?? ''}`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition">
              {columns.map((c, i) => (
                <td
                  key={i}
                  className={`px-4 py-2.5 text-${c.align ?? 'left'} ${c.className ?? ''}`}
                >
                  {c.accessor(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
