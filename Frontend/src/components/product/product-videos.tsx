'use client';

import { useId, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  featuredProductVideos,
  productVideos,
  type ProductVideo,
} from '@/lib/constants/product-videos';

export function ProductVideos({ sku }: { sku?: string }) {
  const videos = sku ? productVideos[sku] : featuredProductVideos;
  if (!videos?.length) return null;
  return <VideoCarousel key={sku ?? 'featured'} videos={videos} />;
}

function VideoCarousel({ videos }: { videos: readonly ProductVideo[] }) {
  const [active, setActive] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const id = useId();
  const multiple = videos.length > 1;
  const move = (step: number) =>
    setActive((index) => (index + step + videos.length) % videos.length);

  return (
    <section
      aria-labelledby={`${id}-heading`}
      aria-roledescription={multiple ? 'carousel' : undefined}
      data-active-video={active + 1}
      className="mt-12 border-t pt-10 sm:mt-16"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id={`${id}-heading`} className="text-2xl font-bold">
            Product videos
          </h2>
          <p className="mt-3 text-muted-foreground">
            Product demonstrations and practical guides from the manufacturers.
          </p>
        </div>
        {multiple && (
          <div className="flex shrink-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous product video"
              aria-controls={`${id}-slides`}
              onClick={() => move(-1)}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Button>
            <span
              aria-live="polite"
              aria-atomic="true"
              className="min-w-12 text-center text-sm text-muted-foreground"
            >
              {active + 1} / {videos.length}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next product video"
              aria-controls={`${id}-slides`}
              onClick={() => move(1)}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </Button>
          </div>
        )}
      </div>
      <div className="max-w-5xl">
        <div
          id={`${id}-slides`}
          role="group"
          aria-label="Product video slides"
          tabIndex={multiple ? 0 : undefined}
          className="overflow-hidden rounded-2xl border bg-background shadow-xs"
          onKeyDown={(event) => {
            if (!multiple || event.target !== event.currentTarget) return;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              move(event.key === 'ArrowRight' ? 1 : -1);
            } else if (event.key === 'Home' || event.key === 'End') {
              event.preventDefault();
              setActive(event.key === 'Home' ? 0 : videos.length - 1);
            }
          }}
          onTouchStart={(event) => {
            if (event.touches.length !== 1) {
              touchStart.current = null;
              return;
            }
            touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
          }}
          onTouchCancel={() => {
            touchStart.current = null;
          }}
          onTouchEnd={(event) => {
            const start = touchStart.current;
            touchStart.current = null;
            if (!start || !multiple || !event.changedTouches.length) return;
            const dx = event.changedTouches[0].clientX - start.x;
            const dy = event.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
          }}
        >
          <div
            className="flex items-stretch transition-transform duration-500 ease-out motion-reduce:transition-none"
            style={{ transform: `translateX(-${active * 100}%)` }}
          >
            {videos.map((video, index) => (
              <figure
                key={video.youtubeId}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${videos.length}: ${video.title}`}
                aria-hidden={index !== active}
                inert={index !== active}
                className="min-w-0 w-full shrink-0"
              >
                <div className="relative aspect-video overflow-hidden bg-secondary">
                  <Image
                    src={`/images/videos/${video.youtubeId}.jpg`}
                    alt=""
                    fill
                    sizes="(max-width: 1023px) 90vw, 1024px"
                    className="object-cover"
                  />
                  {index === active && (
                    <iframe
                      key={video.youtubeId}
                      src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}`}
                      title={video.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full border-0"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  )}
                </div>
                <figcaption className="touch-pan-y p-5 sm:p-6">
                  <p className="font-semibold">{video.title}</p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <a
                      href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline underline-offset-4"
                    >
                      Watch on YouTube<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <a
                      href={video.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground underline underline-offset-4"
                    >
                      Manufacturer source<span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
        {multiple && (
          <div
            className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3"
            aria-label="Choose a product video"
          >
            {videos.map((video, index) => (
              <button
                type="button"
                key={video.youtubeId}
                aria-label={`Show video ${index + 1}: ${video.title}`}
                aria-pressed={active === index}
                aria-controls={`${id}-slides`}
                onClick={() => setActive(index)}
                className={`group flex min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-accent/50 sm:flex-col sm:items-start lg:flex-row lg:items-center ${active === index ? 'border-primary bg-accent ring-1 ring-primary' : 'bg-background'}`}
              >
                <span className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-secondary sm:w-full lg:w-24">
                  <Image
                    src={`/images/videos/${video.youtubeId}.jpg`}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 96px, (min-width: 640px) 30vw, 96px"
                    className="object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <Play aria-hidden="true" className="size-5 fill-white text-white" />
                  </span>
                </span>
                <span className="min-w-0 text-sm leading-snug font-medium break-words">
                  {video.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
