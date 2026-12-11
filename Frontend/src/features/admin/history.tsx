'use client';
import { useState } from 'react';
import { useManagementReadQuery, useManagementWriteMutation } from '@/store/api/managementApi';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ExportCsv } from './export';
export function History({ section }: { section: string }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const result = useManagementReadQuery(
    `admin/${section}?page=${page}&limit=20&q=${encodeURIComponent(q)}`,
  );
  const [write, writing] = useManagementWriteMutation();
  const data = result.data as
    | {
        data: {
          id: string;
          message?: string;
          action?: string;
          actorName?: string;
          targetId?: string;
          productId?: string;
          reason?: string;
          before?: number;
          after?: number;
          createdAt: string;
          read?: boolean;
        }[];
        total: number;
      }
    | undefined;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">
          {section === 'activity'
            ? 'Activity logs'
            : section === 'notifications'
              ? 'Notifications'
              : 'Inventory history'}
        </h1>
        <ExportCsv section={section} />
      </div>
      <Input
        aria-label="Search history"
        type="search"
        value={q}
        placeholder="Search history"
        onChange={(e) => {
          setQ(e.target.value);
          setPage(1);
        }}
      />
      {writing.error && <ErrorState error={writing.error} />}
      {result.isLoading ? (
        <LoadingSpinner />
      ) : result.error ? (
        <ErrorState error={result.error} retry={result.refetch} />
      ) : (
        data?.data.map((r) => (
          <article key={r.id} className="space-y-2 rounded-xl border bg-background p-5">
            <h2 className="font-semibold">{r.message || r.action || r.reason}</h2>
            <p className="break-all text-sm">
              {r.actorName} {r.targetId || r.productId}
            </p>
            {r.before !== undefined && (
              <p>
                {r.before} → {r.after} units
              </p>
            )}
            <time className="text-xs text-muted-foreground">
              {new Date(r.createdAt).toLocaleString()}
            </time>
            {section === 'notifications' && (
              <Button
                variant="outline"
                size="sm"
                disabled={r.read || writing.isLoading}
                onClick={() =>
                  void write({ path: `admin/notifications/${r.id}`, method: 'PATCH' })
                    .unwrap()
                    .catch(() => undefined)
                }
              >
                {r.read ? 'Read' : 'Mark read'}
              </Button>
            )}
          </article>
        ))
      )}
      {data?.total === 0 && <p>No records yet.</p>}
      <div className="flex items-center gap-4">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="outline"
          disabled={page * 20 >= (data?.total ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
