'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { saveCsv } from './export';
import { env } from '@/config/env';
import { useGetAnalyticsQuery } from '@/store/api/adminApi';
import {
  FeatureUnavailable,
  LoadingSpinner,
  ErrorState,
  EmptyState,
} from '@/components/common/states';
const Chart = dynamic(() => import('@/components/admin/chart'), {
  loading: () => <LoadingSpinner />,
});
export function AdminAnalytics() {
  const [period, setPeriod] = useState('monthly');
  const { data, isLoading, error, refetch } = useGetAnalyticsQuery(
    { period },
    { skip: !env.admin },
  );
  if (!env.admin) return <FeatureUnavailable title="Store analytics" />;
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <label>
          Period
          <select
            className="ml-3 rounded-lg border p-3"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {['daily', 'weekly', 'monthly', 'yearly'].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <Button
          variant="outline"
          disabled={!data?.length}
          onClick={() =>
            saveCsv(
              `sales-${period}`,
              (data ?? []).map((p) => ({ ...p })),
            )
          }
        >
          Export CSV / Excel
        </Button>
        <Button variant="outline" onClick={() => window.print()}>
          Print / save PDF
        </Button>
      </div>
      {data?.length ? (
        <Chart data={data} />
      ) : (
        <EmptyState
          title="No analytics yet"
          description="Revenue trends will appear after your first orders."
        />
      )}
    </div>
  );
}
