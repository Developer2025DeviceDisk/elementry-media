'use client';
import { useState } from 'react';
import { env } from '@/config/env';
import { useDebounce } from '@/hooks/use-debounce';
import { useGetAdminProductsQuery, useDeleteProductMutation } from '@/store/api/adminApi';
import type { Product } from '@/types/product';
import { DataTable } from '@/components/admin/data-table';
import { Pagination } from '@/components/common/pagination';
import { FeatureUnavailable, LoadingSpinner, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmationDialog } from '@/components/ui/alert-dialog';
import { money } from '@/lib/utils';
import { AdminProductForm } from './product-form';
export function AdminProducts() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const search = useDebounce(q);
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const {
    currentData: data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetAdminProductsQuery({ page, limit: 20, q: search, status, sort }, { skip: !env.admin });
  const [remove, removing] = useDeleteProductMutation();
  if (!env.admin) return <FeatureUnavailable title="Product management" />;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="w-full max-w-sm">
          <label htmlFor="admin-search" className="sr-only">
            Search products
          </label>
          <Input
            id="admin-search"
            type="search"
            placeholder="Search products"
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <label className="flex flex-col gap-2 text-sm">
          Visibility / stock
          <select
            aria-label="Visibility / stock"
            className="rounded-lg border bg-background p-3"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {[
              ['', 'All products'],
              ['active', 'Visible'],
              ['inactive', 'Hidden'],
              ['out-of-stock', 'Out of stock'],
              ['low-stock', 'Low stock'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Sort products
          <select
            aria-label="Sort products"
            className="rounded-lg border bg-background p-3"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            {[
              ['newest', 'Newest'],
              ['oldest', 'Oldest'],
              ['name', 'Name'],
              ['price-asc', 'Price: low to high'],
              ['price-desc', 'Price: high to low'],
              ['stock', 'Stock'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={() => setEditing('new')}>Create product</Button>
      </div>
      {editing && (
        <AdminProductForm
          key={editing === 'new' ? 'new' : editing.id}
          product={editing === 'new' ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      )}
      {removing.error && <ErrorState error={removing.error} />}
      {isLoading || (isFetching && !data) ? (
        <LoadingSpinner />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : (
        <DataTable
          rows={data?.data ?? []}
          caption="Products"
          columns={[
            {
              key: 'name',
              header: 'Product',
              cell: (row) => <span className="font-medium">{row.name}</span>,
            },
            { key: 'sku', header: 'SKU', cell: (row) => row.sku },
            { key: 'price', header: 'Price', cell: (row) => money(row.price, row.currency) },
            { key: 'stock', header: 'Stock', cell: (row) => row.stock },
            {
              key: 'active',
              header: 'Visibility',
              cell: (row) => (row.active ? 'Visible' : 'Hidden'),
            },
            {
              key: 'actions',
              header: 'Actions',
              cell: (row) => (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isFetching}
                    onClick={() => setEditing(row)}
                  >
                    Edit
                  </Button>
                  <ConfirmationDialog
                    title="Delete product?"
                    description={`Remove ${row.name} from the catalog?`}
                    disabled={removing.isLoading || isFetching}
                    onConfirm={() => {
                      void remove(row.id)
                        .unwrap()
                        .catch(() => undefined);
                    }}
                  >
                    <Button variant="ghost" size="sm" disabled={isFetching}>
                      Delete
                    </Button>
                  </ConfirmationDialog>
                </div>
              ),
            },
          ]}
        />
      )}
      <Pagination
        page={page}
        hasNext={(data?.data.length ?? 0) === 20}
        disabled={isFetching}
        onChange={setPage}
      />
    </>
  );
}
