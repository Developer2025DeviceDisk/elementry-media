'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useManagementReadQuery, useManagementWriteMutation } from '@/store/api/managementApi';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { money } from '@/lib/utils';
import { ExportCsv } from './export';
interface AdminOrder {
  id: string;
  status: string;
  fulfillmentStatus: string;
  total: string;
  currency: string;
  createdAt: string;
  customer: { name: string; email: string } | null;
  address?: {
    name: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    region: string;
    postalCode: string;
    country: string;
  };
  items: {
    id: string;
    name: string;
    sku: string;
    quantity: number;
    unitPrice: string;
    variantName?: string;
  }[];
  totals?: { subtotal: string; tax: string; discount: string; shipping: string };
  paymentMethod?: string;
  shippingMethod?: string;
  tracking?: { carrier: string; trackingNumber: string } | null;
  returnRequest?: {
    _id: string;
    status: string;
    reason: string;
    refundReference: string | null;
    refundAmount: string | null;
  } | null;
}
export function AdminOrders() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const params = new URLSearchParams({
    q,
    ...(status ? { status } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  }).toString();
  const result = useManagementReadQuery(`admin/orders?page=${page}&limit=20&${params}`);
  const data = result.data as { data: AdminOrder[]; total: number } | undefined;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Orders</h1>
        <ExportCsv section="orders" params={params} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          aria-label="Search orders"
          type="search"
          placeholder="Order ID, name or email"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <label>
          Status
          <select
            className="ml-2 rounded-lg border p-2"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            {['PENDING', 'PAID', 'FULFILLED', 'CANCELLED'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <Input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          To
          <Input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      {result.isLoading ? (
        <LoadingSpinner />
      ) : result.error ? (
        <ErrorState error={result.error} retry={result.refetch} />
      ) : (
        data?.data.map((o) => (
          <article
            key={o.id}
            className="flex flex-wrap items-center gap-5 rounded-xl border bg-background p-5"
          >
            <div className="min-w-0 flex-1">
              <Link className="font-semibold text-primary underline" href={`/admin/orders/${o.id}`}>
                Order {o.id.slice(0, 8)}
              </Link>
              <p className="break-words text-sm">
                {o.customer?.name} · {o.customer?.email}
              </p>
              <p className="mt-2 text-xs">
                {o.status} · {o.fulfillmentStatus} · {new Date(o.createdAt).toLocaleDateString()}
              </p>
            </div>
            <p className="font-semibold">{money(o.total, o.currency)}</p>
            <Button asChild variant="outline">
              <Link href={`/admin/orders/${o.id}`}>View details</Link>
            </Button>
          </article>
        ))
      )}
      {data?.total === 0 && <p>No matching orders.</p>}
      <div className="flex items-center gap-4">
        <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="outline"
          disabled={page * 20 >= (data?.total ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
export function AdminOrderDetails({ id, invoice = false }: { id: string; invoice?: boolean }) {
  const result = useManagementReadQuery(`admin/orders/${encodeURIComponent(id)}`);
  const order = result.data as AdminOrder | undefined;
  const [write, writing] = useManagementWriteMutation();
  const [success, setSuccess] = useState('');
  if (result.isLoading) return <LoadingSpinner />;
  if (result.error) return <ErrorState error={result.error} retry={result.refetch} />;
  if (!order) return null;
  return (
    <article className="space-y-6 rounded-xl border bg-background p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="break-all text-2xl font-bold">
          {invoice ? 'Invoice' : 'Order'} {order.id}
        </h1>
        {invoice ? (
          <Button onClick={() => window.print()}>Print / save PDF</Button>
        ) : (
          <Button asChild variant="outline">
            <Link href={`/admin/orders/${id}/invoice`}>Invoice / PDF</Link>
          </Button>
        )}
      </div>
      <p>
        {new Date(order.createdAt).toLocaleString()} · {order.status} · {order.fulfillmentStatus}
      </p>
      <p>
        {order.customer?.name} · {order.customer?.email}
      </p>
      {order.address && (
        <address className="not-italic">
          {order.address.name}
          <br />
          {order.address.line1} {order.address.line2}
          <br />
          {order.address.city}, {order.address.region} {order.address.postalCode}
          <br />
          {order.address.country} · {order.address.phone}
        </address>
      )}
      <div className="divide-y">
        {order.items.map((i) => (
          <div className="flex flex-wrap justify-between gap-3 py-4" key={i.id}>
            <div>
              <p className="font-medium">
                {i.name} {i.variantName}
              </p>
              <p className="text-sm text-muted-foreground">
                {i.sku} · Quantity {i.quantity}
              </p>
            </div>
            <p>{money(i.unitPrice, order.currency)} per item</p>
          </div>
        ))}
      </div>
      {order.totals && (
        <dl className="space-y-2">
          {Object.entries(order.totals).map(([key, value]) => (
            <div className="flex justify-between" key={key}>
              <dt className="capitalize">{key}</dt>
              <dd>{money(value, order.currency)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-xl font-semibold">Total: {money(order.total, order.currency)}</p>
      <p>
        Payment: {order.paymentMethod || 'Legacy order'} · Shipping:{' '}
        {order.shippingMethod || 'See tracking'}
      </p>
      {order.tracking && (
        <p>
          Courier: {order.tracking.carrier} · Tracking: {order.tracking.trackingNumber}
        </p>
      )}
      {!invoice && (
        <>
          <form
            className="grid gap-4 border-t pt-6 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const body = Object.fromEntries([...form].filter(([, v]) => v !== ''));
              try {
                await write({ path: `admin/orders/${id}`, method: 'PATCH', body }).unwrap();
                setSuccess('Order updated.');
              } catch {
                /* displayed below */
              }
            }}
          >
            <h2 className="text-xl font-semibold sm:col-span-2">Update order</h2>
            <label>
              Payment / order status
              <select
                name="status"
                defaultValue={order.status}
                className="mt-2 w-full rounded-lg border p-3"
              >
                {['PENDING', 'PAID', 'FULFILLED', 'CANCELLED'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Fulfillment status
              <select
                name="fulfillmentStatus"
                defaultValue={order.fulfillmentStatus}
                className="mt-2 w-full rounded-lg border p-3"
              >
                {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Cash collection / payment reference
              <Input name="paymentReference" />
            </label>
            <label>
              Courier
              <Input name="carrier" defaultValue={order.tracking?.carrier} />
            </label>
            <label>
              Tracking number
              <Input name="trackingNumber" defaultValue={order.tracking?.trackingNumber} />
            </label>
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Move fulfillment forward one stage at a time. Record collected payment before
              delivery. Shipped orders use the return workflow.
            </p>
            <Button disabled={writing.isLoading}>Save order</Button>
          </form>
          {order.returnRequest && (
            <form
              className="grid gap-4 border-t pt-6 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                try {
                  await write({
                    path: `admin/account/returns/${order.returnRequest!._id}`,
                    method: 'PATCH',
                    body: {
                      status: String(form.get('status')),
                      note: String(form.get('note')),
                      ...(form.get('refundReference')
                        ? { refundReference: String(form.get('refundReference')) }
                        : {}),
                    },
                  }).unwrap();
                  setSuccess('Return updated.');
                } catch {
                  /* displayed */
                }
              }}
            >
              <h2 className="text-xl font-semibold sm:col-span-2">Return / refund</h2>
              <p className="sm:col-span-2">
                {order.returnRequest.reason} · {order.returnRequest.status}
              </p>
              <label>
                Next status
                <select name="status" className="mt-2 w-full rounded-lg border p-3">
                  {['APPROVED', 'REJECTED', 'RECEIVED', 'REFUND_PENDING', 'REFUNDED'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Review note
                <Input name="note" required />
              </label>
              <label>
                Completed external refund reference
                <Input name="refundReference" />
              </label>
              <p className="text-sm sm:col-span-2">
                Refund transfers are performed externally. Mark refunded only after the transfer is
                completed.
              </p>
              <Button disabled={writing.isLoading}>Save return decision</Button>
            </form>
          )}
          {writing.error && <ErrorState error={writing.error} />}
          {success && <p role="status">{success}</p>}
        </>
      )}
    </article>
  );
}
