import type { Metadata } from 'next';
import { BlogCards } from '@/components/home/blog-section';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { getStoreContent } from '@/lib/api/content.server';
export async function generateMetadata(): Promise<Metadata> {
  const settings = (await getStoreContent())?.settings[0];
  return {
    title: settings?.blogTitle,
    description: settings?.blogDescription,
    alternates: { canonical: '/blog' },
  };
}
export default async function BlogPage() {
  const content = await getStoreContent();
  const settings = content?.settings[0];
  return (
    <div className="container py-10 sm:py-16">
      <Breadcrumbs items={[{ label: 'Blog' }]} />
      {settings?.blogEyebrow && (
        <p className="mt-6 text-sm font-semibold tracking-widest text-primary uppercase">
          {settings.blogEyebrow}
        </p>
      )}
      <h1 className="mt-3 text-4xl font-bold sm:text-5xl">{settings?.blogTitle}</h1>
      <p className="mt-5 mb-12 max-w-2xl text-lg text-muted-foreground">
        {settings?.blogDescription}
      </p>
      <BlogCards posts={content?.blogs ?? []} />
    </div>
  );
}
