import { Quote, MessageSquare } from 'lucide-react';
import { testimonials, contact, sampleCustomerContent } from '@/lib/constants/company';
import { Rating } from '@/components/product/rating';
import { Button } from '@/components/ui/button';

export function Testimonials() {
  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="border-y bg-surface py-16 sm:py-20"
    >
      <div className="container">
        <p className="text-xs font-bold tracking-widest text-primary uppercase">
          Your Experience Matters
        </p>
        <h2 id="testimonials-heading" className="mt-3 text-3xl font-bold sm:text-4xl">
          Customer Testimonials
        </h2>
        {sampleCustomerContent && (
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
            Sample reviews with fictional names and ratings, shown for illustration.
          </p>
        )}
        {testimonials.length ? (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {testimonials.map((item) => (
              <figure
                key={`${item.name}-${item.company ?? ''}`}
                className="flex flex-col rounded-2xl border bg-background p-7 shadow-xs"
              >
                <Quote className="mb-5 size-8 text-primary" aria-hidden="true" />
                {item.rating !== undefined && <Rating value={item.rating} />}
                <blockquote className="my-5 flex-1 text-lg leading-relaxed">
                  {item.review}
                </blockquote>
                <figcaption className="border-t pt-5">
                  <p className="font-semibold">{item.name}</p>
                  {item.company && <p className="text-sm text-muted-foreground">{item.company}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-6 rounded-2xl border bg-background p-7 sm:flex-row sm:items-center sm:p-10">
            <MessageSquare
              className="size-12 shrink-0 stroke-[1.5] text-primary"
              aria-hidden="true"
            />
            <div className="flex-1">
              <h3 className="text-xl font-semibold">Have you worked with our team?</h3>
              <p className="mt-2 max-w-2xl text-muted-foreground">
                Customer stories will be published here with permission. Share your experience with
                our products, installation or support.
              </p>
            </div>
            <Button asChild className="shrink-0">
              <a href={`mailto:${contact.email}?subject=My%20EMT%20experience`}>
                Share your feedback
              </a>
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
