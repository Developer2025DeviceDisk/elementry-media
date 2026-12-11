import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { env } from '@/config/env';
import type { BlogPost } from '@/types/content';
import { getStoreContent } from '@/lib/api/content.server';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { RichContent } from '@/components/common/rich-content';
import { Button } from '@/components/ui/button';
interface Props {
  params: Promise<{ slug: string }>;
}
const getPost = cache(async (slug: string) => {
  if (!env.apiUrl) notFound();
  const response = await fetch(`${env.apiUrl}/content/blogs/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('Article content is unavailable');
  return response.json() as Promise<BlogPost>;
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return {
    title: post.seo?.title || post.name,
    description: post.seo?.description || post.excerpt,
    keywords: post.seo?.keywords,
    alternates: { canonical: post.seo?.canonical || `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.seo?.title || post.name,
      description: post.seo?.description || post.excerpt,
      ...(post.seo?.image || post.image ? { images: [post.seo?.image || post.image] } : {}),
    },
  };
}
export default async function BlogPostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  const settings = (await getStoreContent())?.settings[0];
  return (
    <div className="container py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Blog', href: '/blog' }, { label: post.name }]} />
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-primary">
          {[post.category, post.readTime].filter(Boolean).join(' · ')}
        </p>
        <h1 className="mt-4 text-4xl leading-tight font-bold sm:text-5xl">{post.name}</h1>
        <p className="mt-5 text-lg text-muted-foreground">{post.excerpt}</p>
        {settings && <p className="mt-5 text-sm text-muted-foreground">By {settings.name}</p>}
        {post.image && (
          <div className="relative my-10 aspect-video overflow-hidden rounded-2xl border bg-surface">
            <Image
              src={post.image}
              alt=""
              fill
              loading="eager"
              sizes="(max-width: 767px) 90vw, 768px"
              className="object-contain p-8"
            />
          </div>
        )}
        <RichContent content={post.content} />
        <div className="mt-12 border-t pt-8">
          <Button asChild variant="outline">
            <Link href="/blog">Back to Blog</Link>
          </Button>
        </div>
      </article>
    </div>
  );
}
