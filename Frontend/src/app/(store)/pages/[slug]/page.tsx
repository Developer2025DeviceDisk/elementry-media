import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { env } from '@/config/env';
import { RichContent } from '@/components/common/rich-content';
import { cache } from 'react';
const pageData = cache(async (slug: string) => {
  if (!env.apiUrl) notFound();
  const response = await fetch(`${env.apiUrl}/content/pages/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('Page content unavailable');
  return response.json() as Promise<{
    name: string;
    content: string;
    seo: {
      title?: string;
      description?: string;
      image?: string;
      canonical?: string;
      keywords?: string;
    };
  }>;
});
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = await pageData(slug);
  return {
    title: p.seo.title || p.name,
    description: p.seo.description,
    keywords: p.seo.keywords,
    alternates: { canonical: p.seo.canonical || `/pages/${slug}` },
    openGraph: p.seo.image ? { images: [p.seo.image] } : undefined,
  };
}
export default async function ContentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await pageData(slug);
  return (
    <article className="container max-w-4xl py-16">
      <h1 className="mb-8 text-4xl font-bold">{p.name}</h1>
      <RichContent content={p.content} />
    </article>
  );
}
