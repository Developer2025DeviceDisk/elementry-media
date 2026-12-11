import type { MetadataRoute } from 'next';
import { env } from '@/config/env';
import { getCatalog } from '@/lib/api/catalog.server';
import { productSlug } from '@/lib/utils';
import { shopCategories } from '@/lib/constants/categories';
import { posts } from '@/lib/constants/blog';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: env.appUrl, changeFrequency: 'daily', priority: 1 },
    { url: `${env.appUrl}/products`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${env.appUrl}/blog`, changeFrequency: 'weekly', priority: 0.7 },
    ...posts.map((post) => ({ url: `${env.appUrl}/blog/${post.slug}`, priority: 0.6 })),
    ...shopCategories.map((category) => ({
      url: `${env.appUrl}/categories/${category.slug}`,
      priority: 0.8,
    })),
  ];
  if (env.apiUrl) {
    const response = await fetch(`${env.apiUrl}/content/sitemap`, { cache: 'no-store' });
    if (response.ok) {
      const managed = (await response.json()) as { path: string; updatedAt: string }[];
      const existing = new Set(entries.map((e) => e.url));
      for (const row of managed)
        if (!existing.has(`${env.appUrl}${row.path}`)) {
          entries.push({ url: `${env.appUrl}${row.path}`, lastModified: row.updatedAt });
          existing.add(`${env.appUrl}${row.path}`);
        }
    } else if (response.status !== 404) throw new Error('Managed sitemap content is unavailable');
  }
  // Reserve space for managed CMS/category URLs. Larger sites need a sitemap index.
  for (let page = 1; page <= 499; page++) {
    if (entries.length >= 49999) break;
    const products = await getCatalog(page, 100); // Let outages fail rather than publishing a silently truncated sitemap.
    entries.push(
      ...products.data.slice(0, 49999 - entries.length).map((product) => ({
        url: `${env.appUrl}/products/${productSlug(product)}`,
        lastModified: product.updatedAt,
        priority: 0.7,
      })),
    );
    if (products.data.length < 100) break;
  }
  return entries;
}
