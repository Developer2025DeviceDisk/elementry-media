'use client';
import { useState } from 'react';
import { useGetAdminProductsQuery, useProductLookupQuery } from '@/store/api/adminApi';
import { useDebounce } from '@/hooks/use-debounce';
import { ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
export function ProductPicker({
  value,
  change,
  excludeId,
}: {
  value: string[];
  change: (ids: string[]) => void;
  excludeId?: string;
}) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounce(q);
  const list = useGetAdminProductsQuery({ page, limit: 10, q: query });
  const selected = useProductLookupQuery(value, { skip: !value.length });
  return (
    <div className="space-y-3">
      <label className="block text-sm">
        Find related products
        <input
          type="search"
          aria-label="Find related products"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className="mt-2 w-full rounded-lg border p-3"
        />
      </label>
      <p className="text-sm text-muted-foreground">
        {value.length} / 30 selected. Only published products appear to customers.
      </p>
      <div className="flex flex-wrap gap-2">
        {value.map((id) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => change(value.filter((v) => v !== id))}
          >
            Remove {selected.data?.find((p) => p.id === id)?.name ?? id}
          </Button>
        ))}
      </div>
      {list.error ? (
        <ErrorState error={list.error} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {list.currentData?.data
            .filter((p) => p.id !== excludeId)
            .map((p) => (
              <label
                key={p.id}
                className="flex min-w-0 items-start gap-3 rounded-lg border p-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={value.includes(p.id)}
                  disabled={list.isFetching || (!value.includes(p.id) && value.length >= 30)}
                  onChange={(e) =>
                    change(e.target.checked ? [...value, p.id] : value.filter((id) => id !== p.id))
                  }
                />
                <span className="min-w-0 break-words">
                  {p.name}
                  <span className="block text-xs text-muted-foreground">
                    {p.sku} · {p.status ?? (p.active ? 'active' : 'inactive')}
                  </span>
                </span>
              </label>
            ))}
        </div>
      )}
      {list.isFetching && <p role="status">Loading related products…</p>}
      {!list.isFetching && !list.currentData?.data.length && <p>No matching products.</p>}
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page === 1 || list.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Previous matches
        </Button>
        <span className="text-sm">Page {page}</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={list.isFetching || page * 10 >= (list.currentData?.total ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          Next matches
        </Button>
      </div>
    </div>
  );
}
