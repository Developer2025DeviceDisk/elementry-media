import type { Metadata } from 'next';
import { BlogCards } from '@/components/home/blog-section';
import { Breadcrumbs } from '@/components/common/breadcrumbs';

export const metadata: Metadata = {
  title: 'Blog',
  description:
    'Practical broadcast, streaming and studio planning guides from Elementry Media Technology.',
  alternates: { canonical: '/blog' },
};

export default function BlogPage() {
  return (
    <div className="container py-10 sm:py-16">
      <Breadcrumbs items={[{ label: 'Blog' }]} />
      <p className="text-sm font-semibold tracking-widest text-primary uppercase">
        The EMT Journal
      </p>
      <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Broadcast ideas, made practical.</h1>
      <p className="mt-5 mb-12 max-w-2xl text-lg text-muted-foreground">
        Explore guides to live production, professional equipment and spaces built for better
        communication.
      </p>
      <BlogCards />
    </div>
  );
}
