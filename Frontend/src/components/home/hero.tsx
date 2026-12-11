'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Banner } from '@/types/content';
import { Radio, MonitorPlay, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Hero({
  banners,
  autoplay,
  interval,
}: {
  banners: Banner[];
  autoplay: boolean;
  interval: number;
}) {
  const slides = banners.map((b) => ({
    ...b,
    title: b.heading,
    action: b.buttonLabel,
    secondary: b.secondaryLabel,
    secondHref: b.secondaryHref,
    label: b.imageCaption,
    image: b.desktopImage,
  }));
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!autoplay || banners.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % banners.length),
      interval,
    );
    return () => window.clearInterval(timer);
  }, [autoplay, interval, banners.length]);

  return (
    <section
      aria-label="Broadcast solutions"
      aria-roledescription="carousel"
      data-active-slide={index + 1}
      className="relative overflow-hidden border-b bg-surface"
    >
      <div className="container grid" aria-live="off">
        {slides.map((slide, position) => {
          const active = position === index % Math.max(1, slides.length);
          const Icon = { radio: Radio, monitor: MonitorPlay, video: Video }[slide.icon] ?? Radio;
          const Heading = position === 0 ? 'h1' : 'h2';
          return (
            <div
              key={slide.title}
              role="group"
              aria-roledescription="slide"
              aria-label={`${position + 1} of ${slides.length}: ${slide.label}`}
              aria-hidden={!active}
              inert={!active}
              className={`col-start-1 row-start-1 grid min-w-0 items-center gap-8 py-10 transition-opacity duration-700 motion-reduce:transition-none sm:py-12 lg:min-h-[580px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14 lg:py-16 ${active ? 'z-10 opacity-100' : 'pointer-events-none opacity-0'}`}
            >
              <div className="min-w-0">
                <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/15 bg-accent px-3 py-1.5 text-xs font-semibold tracking-widest text-accent-foreground uppercase">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" />
                  {slide.eyebrow}
                </p>
                <Heading className="mt-5 max-w-xl text-4xl leading-[1.1] font-semibold tracking-tight text-secondary sm:text-5xl lg:text-[56px]">
                  {slide.title}
                </Heading>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {slide.description}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  {slide.href && slide.action && (
                    <Button asChild>
                      <Link href={slide.href}>{slide.action}</Link>
                    </Button>
                  )}
                  {slide.secondHref && slide.secondary && (
                    <Button asChild variant="outline">
                      <Link href={slide.secondHref}>{slide.secondary}</Link>
                    </Button>
                  )}
                </div>
              </div>
              <div className="studio-visual min-w-0 overflow-hidden rounded-3xl border border-secondary/10 p-6 text-secondary-foreground shadow-xl shadow-secondary/10 sm:p-8">
                <div className="mb-7 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium tracking-widest text-white/70 uppercase">
                    {slide.imageOverline}
                  </span>
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-[#8edbd1]" />
                </div>
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
                  <picture>
                    <source media="(max-width: 767px)" srcSet={slide.mobileImage || slide.image} />
                    <img
                      src={slide.image}
                      alt={slide.imageAlt}
                      className="absolute inset-0 h-full w-full object-contain p-6 sm:p-10"
                    />
                  </picture>
                </div>
                <div className="mt-5 flex items-center gap-3 border-t border-white/15 pt-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                    <Icon className="size-5 text-[#8edbd1]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{slide.label}</p>
                    <p className="mt-0.5 text-xs text-white/60">{slide.imageFooter}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="container flex justify-center gap-2 pb-6" aria-hidden="true">
        {slides.map((slide, position) => (
          <span
            key={slide.id}
            className={`h-1 w-9 rounded-full transition-colors duration-700 motion-reduce:transition-none ${position === index % Math.max(1, slides.length) ? 'bg-primary' : 'bg-border'}`}
          />
        ))}
      </div>
    </section>
  );
}
