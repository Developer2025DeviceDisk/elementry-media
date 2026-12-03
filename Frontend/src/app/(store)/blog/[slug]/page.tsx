import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { posts, findPost } from '@/lib/constants/blog';
import { Breadcrumbs } from '@/components/common/breadcrumbs';
import { Button } from '@/components/ui/button';

interface Props {
  params: Promise<{ slug: string }>;
}
export const dynamicParams = false;
export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  return post
    ? {
        title: post.title,
        description: post.excerpt,
        alternates: { canonical: `/blog/${post.slug}` },
        openGraph: { type: 'article', title: post.title, description: post.excerpt },
      }
    : { title: 'Article not found', robots: { index: false } };
}
export default async function BlogPostPage({ params }: Props) {
  const post = findPost((await params).slug);
  if (!post) notFound();
  return (
    <div className="container py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Blog', href: '/blog' }, { label: post.title }]} />
      <article className="mx-auto max-w-3xl">
        <p className="text-sm font-semibold text-primary">
          {post.category} · {post.readTime}
        </p>
        <h1 className="mt-4 text-4xl leading-tight font-bold sm:text-5xl">{post.title}</h1>
        <p className="mt-5 text-lg text-muted-foreground">{post.excerpt}</p>
        <p className="mt-5 text-sm text-muted-foreground">By Elementry Media Technology</p>
        <div className="relative my-10 aspect-[16/9] overflow-hidden rounded-2xl border bg-surface">
          <Image
            src={post.image}
            alt="Professional broadcast equipment"
            fill
            loading="eager"
            sizes="(max-width: 767px) 90vw, 768px"
            className="object-contain p-8"
          />
        </div>
        <div className="space-y-9">
          {post.sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-2xl font-bold">{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-base leading-relaxed text-muted-foreground">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap gap-4 border-t pt-8">
          <Button asChild>
            <Link href="/#contact">Discuss your project</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/blog">Back to Blog</Link>
          </Button>
        </div>
      </article>
    </div>
  );
}
