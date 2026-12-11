'use client';
import { env } from '@/config/env';
import { useGetReviewsQuery } from '@/store/api/reviewApi';
import { useCreateReviewMutation } from '@/store/api/reviewApi';
import { useGetCurrentUserQuery } from '@/store/api/authApi';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingSpinner } from '@/components/common/states';
import { Pagination } from '@/components/common/pagination';
import { Rating } from './rating';
export function ReviewList({ productId }: { productId: string }) {
  const [page, setPage] = useState(1);
  const [create, creating] = useCreateReviewMutation();
  const user = useGetCurrentUserQuery();
  const [submitted, setSubmitted] = useState(false);
  const { data, isLoading, error, refetch } = useGetReviewsQuery(
    { productId, page },
    { skip: !env.commerce },
  );
  if (!env.commerce) return null;
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  return (
    <section className="mt-12">
      <h2 className="mb-6 text-2xl font-semibold">Customer reviews</h2>
      {user.data?.user && (
        <form
          className="mb-6 space-y-3 rounded-xl border p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            try {
              await create({
                productId,
                rating: Number(form.get('rating')),
                comment: String(form.get('comment')),
              }).unwrap();
              setSubmitted(true);
            } catch {
              /* error below */
            }
          }}
        >
          <h3 className="font-semibold">Review your delivered purchase</h3>
          <label className="block">
            Rating
            <select className="ml-3 rounded-lg border p-2" name="rating">
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="block">
            Your review
            <textarea
              name="comment"
              required
              minLength={3}
              maxLength={5000}
              className="mt-2 block w-full rounded-lg border p-3"
            />
          </label>
          <Button disabled={creating.isLoading || submitted}>Submit review</Button>
          {submitted && <p role="status">Your review is awaiting moderation.</p>}
          {creating.error && <ErrorState error={creating.error} />}
        </form>
      )}
      {data?.data.length ? (
        <div className="space-y-4">
          {data.data.map((review) => (
            <article key={review.id} className="rounded-lg border p-5">
              <div className="flex justify-between">
                <h3 className="font-medium">{review.author}</h3>
                <Rating value={review.rating} />
              </div>
              <p className="mt-3 text-muted-foreground">{review.comment}</p>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title="No reviews yet" description="Be the first to share your experience." />
      )}
      <Pagination page={page} hasNext={(data?.data.length ?? 0) === 10} onChange={setPage} />
    </section>
  );
}
