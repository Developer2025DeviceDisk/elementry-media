'use client';
import {
  useGetAdminProductQuery,
  useProductLookupQuery,
  useGetProductOptionsQuery,
} from '@/store/api/adminApi';
import { ProductGallery } from '@/components/product/product-gallery';
import { ProductContent } from '@/components/product/product-content';
import { ProductVideos } from '@/components/product/product-videos';
import { StockStatus } from '@/components/product/stock-status';
import { PriceDisplay } from '@/components/product/price-display';
import { Button } from '@/components/ui/button';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
export function ProductPreview({ id, close }: { id: string; close: () => void }) {
  const result = useGetAdminProductQuery(id, { refetchOnMountOrArgChange: true });
  const p = result.currentData;
  const options = useGetProductOptionsQuery();
  const related = useProductLookupQuery(p?.relatedProductIds ?? [], {
    skip: !p?.relatedProductIds?.length,
  });
  return (
    <section
      aria-label="Product preview"
      className="mb-8 space-y-6 rounded-2xl border bg-background p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Product preview</h2>
        <Button type="button" variant="outline" onClick={close}>
          Close preview
        </Button>
      </div>
      {result.isLoading || (!p && !result.error) ? (
        <LoadingSpinner />
      ) : result.error ? (
        <ErrorState error={result.error} retry={result.refetch} />
      ) : (
        p && (
          <>
            <div className="grid gap-6 lg:grid-cols-2">
              <ProductGallery name={p.name} images={p.images} />
              <div className="space-y-4">
                <h3 className="text-3xl font-bold">{p.name}</h3>
                <p>SKU: {p.sku}</p>
                <p className="font-medium">
                  Status: {p.status ?? (p.active ? 'active' : 'inactive')}
                </p>
                <PriceDisplay price={p.price} regularPrice={p.regularPrice} currency={p.currency} />
                <StockStatus stock={p.stock} availability={p.availability} />
                <p>Stock quantity: {p.stock}</p>
                <p>
                  {[
                    options.data?.categories.find((c) => c.slug === p.category)?.name ?? p.category,
                    options.data?.categories.find((c) => c.slug === p.subcategory)?.name ??
                      p.subcategory,
                  ]
                    .filter(Boolean)
                    .join(' / ')}
                </p>
                {p.brand && <p>Brand: {p.brand}</p>}
                <p className="whitespace-pre-line">{p.shortDescription}</p>
                <p className="break-words text-sm">Labels: {p.flags?.join(', ') || 'None'}</p>
                <p className="break-words text-sm">Tags: {p.tags?.join(', ') || 'None'}</p>
              </div>
            </div>
            <ProductContent product={p} />
            <ProductVideos videos={p.videos ?? []} heading="Product videos" description="" />
            {!!p.variants?.length && (
              <section>
                <h3 className="text-xl font-semibold">Variations</h3>
                <ul className="mt-3 space-y-2">
                  {p.variants.map((v) => (
                    <li key={v.id}>
                      {v.name} · {v.sku} · {v.stock} units ·{' '}
                      {v.attributes?.map((a) => `${a.name}: ${a.value}`).join(', ')}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!p.relatedProductIds?.length && (
              <section>
                <h3 className="text-xl font-semibold">Related products</h3>
                {related.error ? (
                  <ErrorState error={related.error} />
                ) : (
                  <ul>
                    {related.data?.map((r) => (
                      <li key={r.id}>
                        {r.name} · {r.sku}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer font-semibold">SEO and URL</summary>
              <dl className="mt-3 grid gap-2 text-sm">
                {[
                  ['URL slug', p.slug],
                  ['SEO title', p.seo?.title],
                  ['Meta description', p.seo?.description],
                  ['Canonical', p.seo?.canonical],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="font-medium">{label}</dt>
                    <dd className="break-words">{value || 'Automatic'}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </>
        )
      )}
    </section>
  );
}
