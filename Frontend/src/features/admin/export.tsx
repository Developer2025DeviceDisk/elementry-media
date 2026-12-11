'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAppDispatch } from '@/store/hooks';
import { managementApi } from '@/store/api/managementApi';
import { apiErrorMessage } from '@/lib/api/errors';
export function saveCsv(name: string, rows: Record<string, unknown>[]) {
  const columns = [...new Set(rows.flatMap(Object.keys))];
  const cell = (v: unknown) => {
    let s = typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? '');
    if (/^[\s]*[=+@-]/.test(s)) s = `'${s}`;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const csv =
    '\ufeff' +
    [
      columns.map(cell).join(','),
      ...rows.map((r) => columns.map((k) => cell(r[k])).join(',')),
    ].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ExportCsv({ section, params = '' }: { section: string; params?: string }) {
  const dispatch = useAppDispatch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div>
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            const rows: Record<string, unknown>[] = [];
            for (let page = 1; ; page++) {
              const request = dispatch(
                managementApi.endpoints.managementRead.initiate(
                  `admin/${section}?page=${page}&limit=100${params ? `&${params}` : ''}`,
                  { forceRefetch: true },
                ),
              );
              try {
                const result = (await request.unwrap()) as {
                  data: Record<string, unknown>[];
                  total: number;
                };
                rows.push(...result.data);
                if (rows.length >= result.total || result.data.length < 100) break;
              } finally {
                request.unsubscribe();
              }
            }
            saveCsv(section, rows);
          } catch (e) {
            setError(apiErrorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? 'Exporting…' : 'Export CSV / Excel'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
