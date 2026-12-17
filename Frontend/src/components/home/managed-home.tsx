'use client';
import Link from 'next/link';
import Image from 'next/image';
import type { Product } from '@/types/product';
import type { StoreContent } from '@/types/content';
import { ProductGrid } from '@/components/product/product-grid';
import { ProductVideos } from '@/components/product/product-videos';
import { BrandDirectory } from '@/components/product/brand-directory';
import { RichContent } from '@/components/common/rich-content';
import { Button } from '@/components/ui/button';
import { useStoreContent } from '@/components/layout/content-provider';
import { Hero } from './hero';
import { Announcements } from './announcements';
import { BlogCards } from './blog-section';

const columns: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
  5: 'sm:grid-cols-2 lg:grid-cols-5',
  6: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6',
};
export function ManagedHome({
  content: initial,
  products,
}: {
  content: StoreContent;
  products?: Product[];
}) {
  const content = useStoreContent() ?? initial;
  const settings = content.settings[0];
  return (
    <>
      {content.banners.length > 0 && (
        <Hero
          banners={content.banners}
          autoplay={settings?.carouselAutoplay ?? false}
          interval={settings?.carouselInterval ?? 5000}
        />
      )}
      {settings?.announcement && (
        <Announcements
          messages={settings.announcement.split('\n').filter(Boolean)}
          label={settings.announcementLabel}
        />
      )}
      {content.sections.map((s) => {
        const items =
          s.items?.filter((i) => i.active !== false).sort((a, b) => a.sortOrder - b.sortOrder) ??
          [];
        const videos =
          s.videoSource === 'inline' || (!s.videoSource && s.videos?.length)
            ? (s.videos ?? [])
            : (content.videos ?? [])
                .filter((v) => v.homepage)
                .map((v) => ({ ...v, title: v.name }));
        if (s.type === 'products' && !(content.productCollections[s.id] ?? []).length)
          return <div key={s.id} id={s.slug} className="scroll-mt-24" />;
        return (
          <section
            id={s.slug}
            key={s.id}
            aria-labelledby={
              s.heading && s.type !== 'videos' ? `section-${s.id}-heading` : undefined
            }
            className={`scroll-mt-24 border-b py-16 sm:py-20 ${s.background === 'surface' ? 'bg-surface' : s.background === 'navy' ? 'bg-secondary text-secondary-foreground' : ''}`}
          >
            <div className={`container ${s.layout === 'centered' ? 'text-center' : ''}`}>
              {s.type !== 'videos' && (
                <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
                  <div className={s.layout === 'centered' ? 'mx-auto' : ''}>
                    {s.eyebrow && (
                      <p className="text-xs font-bold tracking-widest text-primary uppercase">
                        {s.eyebrow}
                      </p>
                    )}
                    {s.heading && (
                      <h2
                        id={`section-${s.id}-heading`}
                        className="mt-3 text-3xl font-bold sm:text-4xl"
                      >
                        {s.heading}
                      </h2>
                    )}
                    {s.description && (
                      <p className="mt-4 max-w-3xl text-lg text-muted-foreground">
                        {s.description}
                      </p>
                    )}
                  </div>
                  {s.type !== 'contact' && s.links?.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {s.links.map((l) => (
                        <Link
                          key={l.href}
                          className="py-2 text-sm font-semibold text-primary hover:underline"
                          href={l.href}
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {s.type === 'products' && (
                <ProductGrid
                  products={
                    content.productCollections[s.id] ??
                    products
                      ?.filter((p) =>
                        s.productIds.length
                          ? s.productIds.includes(p.id)
                          : !s.productFlag || p.flags?.includes(s.productFlag),
                      )
                      .slice(0, 12) ??
                    []
                  }
                />
              )}
              {s.type === 'content' && (
                <div
                  className={`grid items-center gap-8 ${s.layout === 'split' || s.image ? 'md:grid-cols-2' : ''}`}
                >
                  <div>
                    <RichContent content={s.content} />
                    {s.badge && (
                      <p className="mt-6 inline-block rounded-xl border bg-accent px-4 py-3 font-semibold text-accent-foreground">
                        {s.badge}
                      </p>
                    )}
                    <div className="mt-5 flex flex-wrap gap-2">
                      {items.map((i, index) => (
                        <span
                          key={index}
                          className="rounded-full border bg-surface px-3 py-2 text-sm"
                        >
                          {i.title}
                        </span>
                      ))}
                    </div>
                  </div>
                  {s.image ? (
                    <Image
                      src={s.image}
                      alt={s.heading}
                      width={800}
                      height={600}
                      className="w-full rounded-2xl object-contain"
                    />
                  ) : (
                    (s.visualTitle || s.visualDescription) && (
                      <div className="studio-visual rounded-3xl p-10 text-secondary-foreground">
                        <p className="text-3xl font-bold">{s.visualTitle}</p>
                        <p className="mt-5 text-white/75">{s.visualDescription}</p>
                      </div>
                    )
                  )}
                </div>
              )}
              {['cards', 'testimonials', 'stats'].includes(s.type) && (
                <div
                  className={`grid gap-5 ${s.type === 'stats' ? 'grid-cols-2 lg:grid-cols-4' : (columns[s.columns] ?? columns[3])}`}
                >
                  {items.map((i, index) => (
                    <article
                      key={index}
                      className={`min-w-0 ${s.type === 'stats' ? 'text-center' : 'rounded-2xl border bg-background p-6 text-foreground shadow-xs'}`}
                    >
                      {i.image && (
                        <Image
                          src={i.image}
                          alt=""
                          width={400}
                          height={240}
                          className="mb-5 h-28 w-full object-contain"
                        />
                      )}
                      {s.type === 'stats' && (
                        <p className="text-4xl font-bold text-primary">
                          {i.value}
                          <span>{i.suffix}</span>
                        </p>
                      )}
                      {i.rating > 0 && (
                        <p aria-label={`${i.rating} out of 5 stars`} className="mb-3 text-primary">
                          {'★'.repeat(i.rating)}
                          {'☆'.repeat(5 - i.rating)}
                        </p>
                      )}
                      <h3 className="mt-2 text-lg font-semibold">
                        {i.href ? (
                          <Link href={i.href} className="hover:text-primary">
                            {i.title}
                          </Link>
                        ) : (
                          i.title
                        )}
                      </h3>
                      {i.subtitle && (
                        <p className="mt-2 text-sm text-muted-foreground">{i.subtitle}</p>
                      )}
                      {i.description && (
                        <p className="mt-3 leading-relaxed text-muted-foreground">
                          {i.description}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {s.type === 'brands' && <BrandDirectory brands={content.brands} />}
              {s.type === 'categories' && (
                <div className={`grid gap-5 ${columns[s.columns] ?? columns[3]}`}>
                  {content.categories.map((c) => (
                    <Link
                      key={c.id}
                      href={`/categories/${c.slug}`}
                      className="rounded-xl border bg-background p-6"
                    >
                      {c.image && (
                        <Image
                          src={c.image}
                          alt=""
                          width={400}
                          height={240}
                          className="mb-5 h-40 w-full object-contain"
                        />
                      )}
                      <h3 className="text-xl font-semibold">{c.name}</h3>
                      <p className="mt-3 text-muted-foreground">{c.description}</p>
                    </Link>
                  ))}
                </div>
              )}
              {s.type === 'faq' &&
                s.faqs.map((f, index) => (
                  <details
                    key={index}
                    className="mb-3 rounded-xl border bg-background p-5 text-foreground"
                  >
                    <summary className="cursor-pointer font-semibold">{f.question}</summary>
                    <p className="mt-3 leading-relaxed">{f.answer}</p>
                  </details>
                ))}
              {s.type === 'videos' && (
                <ProductVideos videos={videos} heading={s.heading} description={s.description} />
              )}
              {s.type === 'blog' && <BlogCards posts={content.blogs ?? []} />}
              {s.type === 'contact' && (
                <div className="grid gap-8 rounded-2xl border bg-background p-6 text-foreground md:grid-cols-2 sm:p-8">
                  <div>
                    <address className="whitespace-pre-line not-italic">
                      {settings?.address}
                    </address>
                    <div className="mt-5 flex flex-col gap-3">
                      {settings?.phone && <a href={`tel:${settings.phone}`}>{settings.phone}</a>}
                      {settings?.supportPhone && (
                        <a href={`tel:${settings.supportPhone}`}>{settings.supportPhone}</a>
                      )}
                      {settings?.email && <a href={`mailto:${settings.email}`}>{settings.email}</a>}
                    </div>
                  </div>
                  <div>
                    <RichContent content={s.content} />
                    <div className="mt-5 flex flex-wrap gap-3">
                      {s.links?.map((l) => (
                        <Button asChild key={l.href}>
                          <Link href={l.href}>{l.label}</Link>
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {s.disclosure && <p className="mt-6 text-sm text-muted-foreground">{s.disclosure}</p>}
            </div>
          </section>
        );
      })}
      {content.campaigns.map((c) => (
        <section className="container py-12" key={c.id}>
          <h2 className="text-2xl font-bold">{c.name}</h2>
          <p className="mt-3">{c.description}</p>
          {c.image && (
            <Image
              src={c.image}
              alt={c.name}
              width={1200}
              height={500}
              className="mt-5 w-full rounded-xl"
            />
          )}
          {c.href && (
            <Link href={c.href} className="mt-5 inline-block text-primary underline">
              Explore offer
            </Link>
          )}
        </section>
      ))}
    </>
  );
}
