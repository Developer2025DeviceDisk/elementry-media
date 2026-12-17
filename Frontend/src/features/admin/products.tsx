'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import { env } from '@/config/env';
import { useDebounce } from '@/hooks/use-debounce';
import {
  useGetAdminProductsQuery,
  useDeleteProductMutation,
  useLazyGetAdminProductQuery,
  useGetProductOptionsQuery,
  useBulkProductsMutation,
} from '@/store/api/adminApi';
import type { Product } from '@/types/product';
import { DataTable } from '@/components/admin/data-table';
import { Pagination } from '@/components/common/pagination';
import { FeatureUnavailable, LoadingSpinner, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmationDialog } from '@/components/ui/alert-dialog';
import { money, productSlug } from '@/lib/utils';
import { productErrorMessage } from '@/lib/api/errors';
import { AdminProductForm } from './product-form';
import { ProductPreview } from './product-preview';
export function AdminProducts() {
  const [page, setPage] = useState(1),
    [q, setQ] = useState(''),
    [status, setStatus] = useState(''),
    [sort, setSort] = useState('newest'),
    [category, setCategory] = useState(''),
    [brand, setBrand] = useState('');
  const [editing, setEditing] = useState<Product | 'new' | null>(null),
    [savedProduct, setSavedProduct] = useState<Product | null>(null),
    [viewing, setViewing] = useState<string | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [action, setAction] = useState('inactive'),
    [message, setMessage] = useState(''),
    [failure, setFailure] = useState('');
  const search = useDebounce(q);
  const list = useGetAdminProductsQuery(
    {
      page,
      limit: 20,
      q: search,
      status,
      sort,
      ...(category ? { category } : {}),
      ...(brand ? { brand } : {}),
    },
    { skip: !env.admin },
  );
  const data = list.currentData;
  const options = useGetProductOptionsQuery(undefined, { skip: !env.admin });
  const [loadProduct, loadingProduct] = useLazyGetAdminProductQuery();
  const [remove, removing] = useDeleteProductMutation();
  const [bulk, bulking] = useBulkProductsMutation();
  const busy =
    q !== search ||
    list.isFetching ||
    bulking.isLoading ||
    removing.isLoading ||
    loadingProduct.isFetching;
  const rows = data?.data ?? [];
  const ids = rows.map((p) => p.id);
  const allSelected = ids.length > 0 && ids.every((id) => selected.includes(id));
  const choose = (id: string, checked: boolean) => {
    setFailure('');
    if (checked && selected.length >= 100) {
      setFailure('Select at most 100 products per action.');
      return;
    }
    setSelected((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((value) => value !== id),
    );
  };
  async function applyBulk() {
    setFailure('');
    try {
      const result = await bulk({ ids: selected, action }).unwrap();
      setMessage(
        `${result.count} product${result.count === 1 ? '' : 's'} ${action === 'delete' ? 'deleted' : `set to ${action}`}.`,
      );
      setSelected([]);
      setEditing(null);
      setSavedProduct(null);
    } catch (e) {
      setFailure(productErrorMessage(e));
    }
  }
  if (!env.admin) return <FeatureUnavailable title="Product management" />;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="w-full sm:max-w-xs">
          <label htmlFor="admin-search" className="mb-2 block text-sm">
            Search products
          </label>
          <Input
            id="admin-search"
            type="search"
            placeholder="Name, SKU or brand"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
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
              ['active', 'Active'],
              ['draft', 'Draft'],
              ['inactive', 'Inactive'],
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
          Filter category
          <select
            aria-label="Filter category"
            className="max-w-64 rounded-lg border bg-background p-3"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {options.data?.categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm">
          Filter brand
          <select
            aria-label="Filter brand"
            className="max-w-64 rounded-lg border bg-background p-3"
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All brands</option>
            {options.data?.brands.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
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
        <Button
          onClick={() => {
            setEditing('new');
            setViewing(null);
            setMessage('');
            setSavedProduct(null);
          }}
        >
          Create product
        </Button>
      </div>
      {loadingProduct.isFetching && (
        <p role="status" className="mb-4">
          Loading product editor…
        </p>
      )}
      {viewing && <ProductPreview key={viewing} id={viewing} close={() => setViewing(null)} />}
      {editing && (
        <AdminProductForm
          key={editing === 'new' ? 'new' : editing.id}
          product={editing === 'new' ? undefined : editing}
          onDone={(saved) => {
            setEditing(null);
            if (saved) {
              setSavedProduct(saved);
              setMessage(
                saved.active && saved.status === 'active'
                  ? `${saved.name} saved and published to the website.`
                  : `${saved.name} saved as ${saved.status ?? 'inactive'}. Choose Active — published to display it on the website.`,
              );
            }
          }}
        />
      )}
      {message && (
        <p role="status" className="mb-5 rounded-xl border bg-accent p-4">
          {message}
          {savedProduct?.active && savedProduct.status === 'active' && (
            <Link
              href={`/products/${productSlug(savedProduct)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-2 font-medium underline"
            >
              View on website
            </Link>
          )}
        </p>
      )}
      {failure && (
        <p role="alert" className="mb-5 text-destructive">
          {failure}
        </p>
      )}
      {removing.error && (
        <p role="alert" className="mb-5 rounded-xl border p-4 text-destructive">
          {productErrorMessage(removing.error)}
        </p>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-4">
        <span className="text-sm font-medium">{selected.length} selected</span>
        <label className="text-sm">
          Bulk action
          <select
            aria-label="Bulk action"
            className="ml-2 rounded-lg border bg-background p-2"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="active">Publish</option>
            <option value="draft">Move to Draft</option>
            <option value="inactive">Deactivate</option>
            <option value="delete">Permanently delete</option>
          </select>
        </label>
        {action === 'delete' ? (
          <ConfirmationDialog
            title="Permanently delete selected products?"
            description={`Delete ${selected.length} selected products? Products with order history are protected; the entire action will be rejected if any selected product has orders.`}
            disabled={busy || !selected.length}
            onConfirm={() => void applyBulk()}
          >
            <Button disabled={busy || !selected.length} variant="outline">
              Apply to selected
            </Button>
          </ConfirmationDialog>
        ) : (
          <Button
            disabled={busy || !selected.length}
            variant="outline"
            onClick={() => void applyBulk()}
          >
            Apply to selected
          </Button>
        )}
        <Button variant="ghost" disabled={!selected.length || busy} onClick={() => setSelected([])}>
          Clear selection
        </Button>
      </div>
      {list.isLoading || (list.isFetching && !data) ? (
        <LoadingSpinner />
      ) : list.error ? (
        <ErrorState error={list.error} retry={list.refetch} />
      ) : (
        <DataTable
          rows={rows}
          caption="Products"
          columns={[
            {
              key: 'select',
              header: (
                <input
                  aria-label="Select all products on this page"
                  type="checkbox"
                  checked={allSelected}
                  disabled={busy || !ids.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      if (new Set([...selected, ...ids]).size > 100) {
                        setFailure('Select at most 100 products per action.');
                        return;
                      }
                      setSelected([...new Set([...selected, ...ids])]);
                    } else setSelected(selected.filter((id) => !ids.includes(id)));
                  }}
                />
              ),
              cell: (r) => (
                <input
                  aria-label={`Select ${r.name}`}
                  type="checkbox"
                  checked={selected.includes(r.id)}
                  disabled={busy}
                  onChange={(e) => choose(r.id, e.target.checked)}
                />
              ),
            },
            {
              key: 'image',
              header: 'Image',
              cell: (r) =>
                r.images?.[0] ? (
                  <img
                    src={r.images[0]}
                    alt={r.name}
                    width={64}
                    height={64}
                    className="size-16 rounded-lg object-contain"
                  />
                ) : (
                  <Package aria-label="No image" className="size-10 text-muted-foreground" />
                ),
            },
            {
              key: 'name',
              header: 'Product',
              cell: (r) => <span className="font-medium">{r.name}</span>,
            },
            { key: 'sku', header: 'SKU', cell: (r) => r.sku },
            {
              key: 'category',
              header: 'Category',
              cell: (r) => (
                <span>
                  {[r.category, r.subcategory]
                    .filter(Boolean)
                    .map(
                      (slug) => options.data?.categories.find((c) => c.slug === slug)?.name ?? slug,
                    )
                    .join(' / ') || 'Uncategorized'}
                </span>
              ),
            },
            { key: 'price', header: 'Price', cell: (r) => money(r.price, r.currency) },
            { key: 'stock', header: 'Stock', cell: (r) => r.stock },
            {
              key: 'status',
              header: 'Status',
              cell: (r) => (
                <span className="capitalize">{r.status ?? (r.active ? 'active' : 'inactive')}</span>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              cell: (r) => (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setViewing(r.id);
                      setEditing(null);
                    }}
                  >
                    View
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={async () => {
                      setFailure('');
                      try {
                        const product = await loadProduct(r.id, false).unwrap();
                        setEditing(product);
                        setViewing(null);
                      } catch (e) {
                        setFailure(productErrorMessage(e));
                      }
                    }}
                  >
                    Edit
                  </Button>
                  <ConfirmationDialog
                    title="Delete product?"
                    description={`Permanently delete ${r.name}? Products with order history must be deactivated instead.`}
                    disabled={busy}
                    onConfirm={() => {
                      void remove(r.id)
                        .unwrap()
                        .then(() => {
                          setMessage('Product deleted.');
                          setSavedProduct(null);
                          setSelected((prev) => prev.filter((id) => id !== r.id));
                          if (viewing === r.id) setViewing(null);
                          if (editing && editing !== 'new' && editing.id === r.id) setEditing(null);
                        })
                        .catch(() => undefined);
                    }}
                  >
                    <Button variant="ghost" size="sm" disabled={busy}>
                      Delete
                    </Button>
                  </ConfirmationDialog>
                </div>
              ),
            },
          ]}
        />
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {data?.total ?? 0} products match the current filters.
      </p>
      <Pagination
        page={page}
        hasNext={page * 20 < (data?.total ?? 0)}
        disabled={busy}
        onChange={setPage}
      />
    </>
  );
}
