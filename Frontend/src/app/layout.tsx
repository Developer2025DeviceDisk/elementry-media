import type { Metadata } from 'next';
import { env } from '@/config/env';
import { jsonLd } from '@/lib/utils';
import Providers from './providers';
import './globals.css';
import { getStoreContent } from '@/lib/api/content.server';
const defaultMetadata: Metadata = {
  metadataBase: new URL(env.appUrl),
  title: {
    default: 'Elementry Media Technology | Broadcast Solutions',
    template: '%s | Elementry Media Technology',
  },
  description:
    'Broadcast equipment, studio solutions, and system integration from Elementry Media Technology.',
  openGraph: {
    type: 'website',
    siteName: 'Elementry Media Technology',
    title: 'Elementry Media Technology | Broadcast Solutions',
    description: 'Broadcast equipment, studio solutions, and system integration.',
    images: ['/opengraph-image'],
  },
  twitter: { card: 'summary_large_image', images: ['/opengraph-image'] },
};
export async function generateMetadata(): Promise<Metadata> {
  const settings = (await getStoreContent())?.settings[0];
  if (!settings) return defaultMetadata;
  const title = settings.seo?.title || settings.name;
  const description = settings.seo?.description;
  return {
    ...defaultMetadata,
    title: { default: title, template: `%s | ${settings.name}` },
    description,
    keywords: settings.seo?.keywords,
    icons: settings.favicon ? { icon: settings.favicon } : undefined,
    openGraph: {
      type: 'website',
      siteName: settings.name,
      title,
      description,
      images: settings.seo?.image ? [settings.seo.image] : ['/opengraph-image'],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: settings.seo?.image ? [settings.seo.image] : ['/opengraph-image'],
    },
  };
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <a
          href="#main-content"
          className="sr-only z-50 rounded bg-background p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <Providers>{children}</Providers>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Elementry Media Technology',
              url: env.appUrl,
            }),
          }}
        />
      </body>
    </html>
  );
}
