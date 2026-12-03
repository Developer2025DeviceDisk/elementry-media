import Image from 'next/image';
import Link from 'next/link';
import { posts } from '@/lib/constants/blog';

export function BlogCards() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {posts.map((post) => (
        <article
          key={post.slug}
          className="group overflow-hidden rounded-2xl border bg-background shadow-xs transition hover:border-primary/40 hover:shadow-md"
        >
          <Link href={`/blog/${post.slug}`} className="block h-full">
            <div className="relative aspect-[16/10] bg-surface">
              <Image
                src={post.image}
                alt=""
                fill
                sizes="(max-width: 767px) 90vw, 380px"
                className="object-contain p-8 transition-transform group-hover:scale-105 motion-reduce:transform-none"
              />
            </div>
            <div className="p-6">
              <p className="text-sm font-medium text-primary">
                {post.category} · {post.readTime}
              </p>
              <h3 className="mt-3 text-xl font-semibold group-hover:text-primary">{post.title}</h3>
              <p className="mt-3 text-muted-foreground">{post.excerpt}</p>
              <span className="mt-5 inline-block text-sm font-semibold text-primary">
                Read article
              </span>
            </div>
          </Link>
        </article>
      ))}
    </div>
  );
}

export function BlogSection() {
  return (
    <section id="blog" aria-labelledby="blog-heading" className="container py-16 sm:py-20">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-primary uppercase">
            Ideas & Know-how
          </p>
          <h2 id="blog-heading" className="mt-3 text-3xl font-bold sm:text-4xl">
            From the Blog
          </h2>
          <p className="mt-4 text-muted-foreground">
            Practical guides for your next production or installation.
          </p>
        </div>
        <Link
          href="/blog"
          className="min-h-11 py-2 text-sm font-semibold text-primary hover:underline"
        >
          View all articles
        </Link>
      </div>
      <BlogCards />
    </section>
  );
}
