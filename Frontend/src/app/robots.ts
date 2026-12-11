import type { MetadataRoute } from 'next';
import { env } from '@/config/env';
import { getStoreContent } from '@/lib/api/content.server';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  const additional = (await getStoreContent())?.settings[0]?.robotsDisallow ?? [];
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/account',
        ...additional,
        '/admin',
        '/profile',
        '/orders',
        '/checkout',
        '/cart',
        '/wishlist',
        '/search',
        '/login',
        '/register',
        '/forgot-password',
        '/reset-password',
      ],
    },
    sitemap: `${env.appUrl}/sitemap.xml`,
  };
}
