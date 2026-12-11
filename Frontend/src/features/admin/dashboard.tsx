'use client';
import { env } from '@/config/env';
import { useGetDashboardQuery } from '@/store/api/adminApi';
import { FeatureUnavailable, LoadingSpinner, ErrorState } from '@/components/common/states';
import { StatsCard } from '@/components/admin/stats-card';
import { money } from '@/lib/utils';
import Link from 'next/link';
export function Dashboard() {
  const { data, isLoading, error, refetch } = useGetDashboardQuery(undefined, { skip: !env.admin });
  if (!env.admin) return <FeatureUnavailable title="Admin dashboard" />;
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  return data ? (
    <div className="space-y-8">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Revenue" value={money(data.revenue, data.currency)} />
        <StatsCard title="Orders" value={data.orders} />
        <StatsCard title="Customers" value={data.customers} />
        <StatsCard title="Low stock products" value={data.lowStock} />
        <StatsCard title="Products" value={data.products} />
        <StatsCard title="Categories" value={data.categories} />
        <StatsCard title="Out of stock" value={data.outOfStock} />
        {['PENDING', 'FULFILLED', 'CANCELLED'].map((s) => (
          <StatsCard
            key={s}
            title={`${s[0] + s.slice(1).toLowerCase()} orders`}
            value={data.statuses?.[s] ?? 0}
          />
        ))}
      </div>
      <nav className="flex flex-wrap gap-4" aria-label="Quick actions">
        <Link className="text-primary underline" href="/admin/products">
          Add products
        </Link>
        <Link className="text-primary underline" href="/admin/categories">
          Add categories
        </Link>
        <Link className="text-primary underline" href="/admin/coupons">
          Create offers
        </Link>
      </nav>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Recent orders</h2>
        {data.recentOrders?.map((o) => (
          <p key={o.id}>
            <Link className="text-primary underline" href={`/admin/orders/${o.id}`}>
              {o.id.slice(0, 8)}
            </Link>{' '}
            · {o.status} · {money(o.total, o.currency)}
          </p>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Top selling products</h2>
        {data.topProducts?.map((p) => (
          <p key={p._id}>
            {p.name} · {p.quantity} sold
          </p>
        ))}
      </section>
    </div>
  ) : null;
}
