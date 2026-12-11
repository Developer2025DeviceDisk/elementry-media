import Image from 'next/image';
import Link from 'next/link';
import type { BlogPost } from '@/types/content';

export function BlogCards({ posts }: { posts: BlogPost[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {posts.map((post) => (
        <article
          key={post.slug}
          className="group overflow-hidden rounded-2xl border bg-background shadow-xs transition hover:border-primary/40 hover:shadow-md"
        >
          <Link href={`/blog/${post.slug}`} className="block h-full">
            {post.image && (
              <div className="relative aspect-[16/10] bg-surface">
                <Image
                  src={post.image}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 90vw, 380px"
                  className="object-contain p-8 transition-transform group-hover:scale-105 motion-reduce:transform-none"
                />
              </div>
            )}
            <div className="p-6">
              <p className="text-sm font-medium text-primary">
                {post.category} · {post.readTime}
              </p>
              <h3 className="mt-3 text-xl font-semibold group-hover:text-primary">{post.name}</h3>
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
