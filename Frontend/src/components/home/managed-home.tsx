'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Product } from '@/types/product';
import type { StoreContent } from '@/types/content';
import { ProductGrid } from '@/components/product/product-grid';
import { RichContent } from '@/components/common/rich-content';
import { Button } from '@/components/ui/button';
import { brandCatalogHref } from '@/lib/constants/brands';

export function ManagedHome({ content, products }: { content: StoreContent; products: Product[] }) {
  const settings = content.settings[0];
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    if (
      !settings?.carouselAutoplay ||
      content.banners.length < 2 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const timer = window.setInterval(
      () => setSlide((s) => (s + 1) % content.banners.length),
      settings.carouselInterval,
    );
    return () => clearInterval(timer);
  }, [settings?.carouselAutoplay, settings?.carouselInterval, content.banners.length]);
  return (
    <>
      {content.banners.length > 0 && (
        <section
          className="border-b bg-surface"
          aria-roledescription="carousel"
          aria-label="Store highlights"
        >
          <div className="container grid">
            {content.banners.map((b, i) => (
              <div
                key={b.id}
                aria-hidden={i !== slide}
                inert={i !== slide}
                className={`${i === slide ? 'z-10 opacity-100' : 'pointer-events-none opacity-0'} col-start-1 row-start-1 grid min-w-0 items-center gap-8 py-12 lg:min-h-[580px] lg:grid-cols-2`}
              >
                <div>
                  <h1 className="text-4xl font-semibold tracking-tight text-secondary sm:text-5xl">
                    {b.heading}
                  </h1>
                  <p className="mt-5 text-lg text-muted-foreground">{b.description}</p>
                  {b.href && b.buttonLabel && (
                    <Button className="mt-8" asChild>
                      <Link href={b.href}>{b.buttonLabel}</Link>
                    </Button>
                  )}
                </div>
                <picture>
                  <source media="(max-width: 767px)" srcSet={b.mobileImage || b.desktopImage} />
                  <img
                    src={b.desktopImage}
                    alt={b.heading}
                    className="aspect-[4/3] w-full rounded-3xl object-contain"
                  />
                </picture>
              </div>
            ))}
          </div>
          <div className="container flex justify-center gap-3 pb-6">
            {content.banners.map((b, i) => (
              <button
                key={b.id}
                aria-label={`Show banner ${i + 1}`}
                aria-pressed={slide === i}
                className={`h-3 w-9 rounded-full ${slide === i ? 'bg-primary' : 'bg-border'}`}
                onClick={() => setSlide(i)}
              />
            ))}
          </div>
        </section>
      )}
      {settings?.announcement && (
        <div className="border-b bg-accent px-5 py-4 text-center font-medium">
          {settings.announcement}
        </div>
      )}
      {content.sections.map((s) => (
        <section
          id={s.slug}
          key={s.id}
          className="scroll-mt-24 border-b py-16 even:bg-surface sm:py-20"
        >
          <div className="container">
            <h2 className="text-3xl font-bold sm:text-4xl">{s.heading}</h2>
            {s.description && (
              <p className="mt-4 max-w-3xl text-lg text-muted-foreground">{s.description}</p>
            )}
            <div className="mt-8">
              {s.type === 'products' && (
                <ProductGrid
                  products={
                    content.productCollections[s.id] ??
                    products
                      .filter((p) =>
                        s.productIds.length
                          ? s.productIds.includes(p.id)
                          : !s.productFlag || p.flags?.includes(s.productFlag),
                      )
                      .slice(0, 12)
                  }
                />
              )}
              {s.type === 'content' && (
                <div className={`grid gap-8 ${s.image ? 'md:grid-cols-2' : ''}`}>
                  <RichContent content={s.content} />
                  {s.image && (
                    <Image
                      src={s.image}
                      alt={s.heading}
                      width={800}
                      height={600}
                      className="w-full rounded-2xl object-contain"
                    />
                  )}
                </div>
              )}
              {s.type === 'brands' && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {content.brands.map((b) => (
                    <article key={b.id} className="rounded-xl border bg-background p-5">
                      {b.logo && (
                        <Image
                          src={b.logo}
                          alt=""
                          width={160}
                          height={80}
                          className="mb-4 h-20 w-full object-contain"
                        />
                      )}
                      <h3 className="font-semibold">
                        <Link href={brandCatalogHref(b.name)}>{b.name}</Link>
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground">{b.description}</p>
                      {b.url && (
                        <a
                          href={b.url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 block text-sm text-primary"
                        >
                          Official website
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {s.type === 'faq' &&
                s.faqs.map((f) => (
                  <details key={f.question} className="mb-3 rounded-xl border bg-background p-5">
                    <summary className="cursor-pointer font-semibold">{f.question}</summary>
                    <p className="mt-3">{f.answer}</p>
                  </details>
                ))}
              {s.type === 'videos' && (
                <div className="grid gap-5 md:grid-cols-3">
                  {s.videos.map((v) => (
                    <article key={v.url} className="rounded-xl border bg-background p-4">
                      {v.thumbnail && (
                        <Image
                          src={v.thumbnail}
                          alt=""
                          width={640}
                          height={360}
                          className="mb-4 w-full rounded-lg"
                        />
                      )}
                      <h3 className="font-semibold">{v.title}</h3>
                      <a
                        className="mt-3 inline-block text-primary underline"
                        href={v.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Watch video
                      </a>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      ))}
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
