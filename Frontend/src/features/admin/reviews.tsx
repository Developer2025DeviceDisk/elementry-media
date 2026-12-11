'use client';
import { useState } from 'react';
import { env } from '@/config/env';
import { useGetAdminReviewsQuery, useModerateReviewMutation } from '@/store/api/adminApi';
import { DataTable } from '@/components/admin/data-table';
import { Pagination } from '@/components/common/pagination';
import { FeatureUnavailable, LoadingSpinner, ErrorState } from '@/components/common/states';
import { ConfirmationDialog } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useManagementWriteMutation } from '@/store/api/managementApi';
export function AdminReviews() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, error, refetch } = useGetAdminReviewsQuery(
    { page, limit: 20 },
    { skip: !env.admin },
  );
  const [remove, removal] = useModerateReviewMutation();
  const [write, writing] = useManagementWriteMutation();
  if (!env.admin) return <FeatureUnavailable title="Review moderation" />;
  return (
    <>
      {removal.error && <ErrorState error={removal.error} />}
      {writing.error && <ErrorState error={writing.error} />}
      {isLoading ? (
        <LoadingSpinner />
      ) : error ? (
        <ErrorState error={error} retry={refetch} />
      ) : (
        <DataTable
          caption="Reviews"
          rows={data?.data ?? []}
          columns={[
            { key: 'author', header: 'Customer', cell: (row) => row.author },
            { key: 'rating', header: 'Rating', cell: (row) => row.rating },
            { key: 'comment', header: 'Review', cell: (row) => row.comment },
            {
              key: 'action',
              header: 'Actions',
              cell: (row) => (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={writing.isLoading}
                    onClick={() =>
                      void write({
                        path: `admin/reviews/${row.id}`,
                        method: 'PATCH',
                        body: { status: 'APPROVED' },
                      })
                        .unwrap()
                        .catch(() => undefined)
                    }
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={writing.isLoading}
                    onClick={() =>
                      void write({
                        path: `admin/reviews/${row.id}`,
                        method: 'PATCH',
                        body: { status: 'REJECTED' },
                      })
                        .unwrap()
                        .catch(() => undefined)
                    }
                  >
                    Reject
                  </Button>
                  <ConfirmationDialog
                    title="Remove this review?"
                    description="The review will be removed from the product page."
                    disabled={removal.isLoading}
                    onConfirm={() => {
                      void remove(row.id)
                        .unwrap()
                        .catch(() => undefined);
                    }}
                  >
                    <Button variant="outline" size="sm">
                      Remove
                    </Button>
                  </ConfirmationDialog>
                </div>
              ),
            },
          ]}
        />
      )}
      <Pagination
        page={page}
        hasNext={(data?.data.length ?? 0) === 20}
        disabled={isFetching}
        onChange={setPage}
      />
    </>
  );
}
