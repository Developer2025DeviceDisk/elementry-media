import type { Metadata } from 'next';
import { connection } from 'next/server';
import { notFound, permanentRedirect } from 'next/navigation';
import { env } from '@/config/env';
import { getProduct, getRelatedProducts } from '@/lib/api/catalog.server';
import { ProductGrid } from '@/components/product/product-grid';
import { productSlug, jsonLd } from '@/lib/utils';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { ErrorState } from '@/components/common/states';
import { ProductGallery } from '@/components/product/product-gallery';
import { ProductDetails } from '@/components/product/product-details';
import { ProductContent } from '@/components/product/product-content';
import { ReviewList } from '@/components/product/review-list';
import { ProductVideos } from '@/components/product/product-videos';
import { getStoreContent } from '@/lib/api/content.server';
interface Props {
  params: Promise<{ slug: string }>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await getProduct(slug);
    return {
      title: product.seo?.title || product.name,
      description: product.seo?.description || product.description?.slice(0, 160),
      keywords: product.seo?.keywords,
      alternates: { canonical: product.seo?.canonical || `/products/${productSlug(product)}` },
      openGraph: {
        title: product.seo?.title || product.name,
        description: product.seo?.description || product.description?.slice(0, 160),
        ...(product.seo?.image ? { images: [product.seo.image] } : {}),
        url: `/products/${productSlug(product)}`,
      },
      twitter: { title: product.name, description: product.description?.slice(0, 160) },
    };
  } catch {
    return { title: 'Product unavailable', robots: { index: false } };
  }
}
export default async function ProductPage({ params }: Props) {
  await connection();
  const { slug } = await params;
  const result = await getProduct(slug)
    .then((product) => ({ product, error: undefined }))
    .catch((error: unknown) => ({ product: undefined, error }));
  if (!result.product) {
    if (
      result.error &&
      typeof result.error === 'object' &&
      'status' in result.error &&
      result.error.status === 404
    )
      notFound();
    return (
      <div className="container py-12">
        <ErrorState error={result.error} />
      </div>
    );
  }
  const product = result.product;
  const content = await getStoreContent();
  const settings = content?.settings[0];
  const brand = content?.brands.find((b) => b.name.toLowerCase() === product.brand?.toLowerCase());
  const category = content?.categories.find((c) => c.slug === product.category);
  const subcategory = content?.categories.find((c) => c.slug === product.subcategory);
  const related = product.relatedProductIds?.length
    ? await getRelatedProducts(product.id)
    : undefined;
  const videos = [
    ...new Map(
      [
        ...(content?.videos ?? [])
          .filter((v) => v.productSkus.includes(product.sku))
          .map((v) => ({ ...v, title: v.name })),
        ...(product.videos ?? []),
      ].map((v) => [v.url, v] as const),
    ).values(),
  ];
  if (slug !== productSlug(product)) permanentRedirect(`/products/${productSlug(product)}`);
  return (
    <div className="container py-8">
      <Breadcrumbs
        items={[
          { label: 'Shop', href: '/products' },
          ...(product.category
            ? [
                {
                  label: category?.name ?? product.category,
                  ...(category
                    ? { href: `/categories/${encodeURIComponent(product.category)}` }
                    : {}),
                },
              ]
            : []),
          { label: product.name },
        ]}
      />
      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <ProductGallery images={product.images} name={product.name} />
        <ProductDetails product={product} brand={brand} />
      </div>
      <ProductContent product={product} />
      <ProductVideos
        videos={videos}
        heading={settings?.videoHeading ?? ''}
        description={settings?.videoDescription ?? ''}
      />
      <ReviewList productId={product.id} />
      {subcategory && (
        <p className="mt-6 text-sm">
          Subcategory:{' '}
          <a className="text-primary underline" href={`/categories/${subcategory.slug}`}>
            {subcategory.name}
          </a>
        </p>
      )}
      {!!related?.data.length && (
        <section aria-label="Related products" className="mt-14 border-t pt-8">
          <h2 className="mb-6 text-2xl font-bold">Related products</h2>
          <ProductGrid products={related.data} />
        </section>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.name,
            description: product.description,
            sku: product.sku,
            ...(product.images?.length
              ? { image: product.images.map((image) => new URL(image, env.appUrl).href) }
              : {}),
            ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
            offers: {
              '@type': 'Offer',
              price: product.price,
              priceCurrency: product.currency,
              ...(product.availability !== 'on-request'
                ? {
                    availability:
                      product.availability !== 'out-of-stock' && product.stock > 0
                        ? 'https://schema.org/InStock'
                        : 'https://schema.org/OutOfStock',
                  }
                : {}),
              url: `${env.appUrl}/products/${productSlug(product)}`,
            },
          }),
        }}
      />
    </div>
  );
}
