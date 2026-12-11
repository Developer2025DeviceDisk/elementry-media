'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useManagementReadQuery, useManagementWriteMutation } from '@/store/api/managementApi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
import { ExportCsv } from './export';
interface Person {
  id: string;
  name: string;
  email: string;
  role: string;
  disabledAt: string | null;
  phone: string;
  purchases: { currency: string; total: string; orders: number }[];
}
interface Profile {
  account: {
    phone: string;
    addresses: { id: string; line1: string; city: string; postalCode: string }[];
  } | null;
  orders: { id: string; status: string; total: string; currency: string }[];
}
const roles = ['SUPER_ADMIN', 'ADMIN', 'PRODUCT_MANAGER', 'ORDER_MANAGER', 'CONTENT_MANAGER'];
export function People({ staff = false }: { staff?: boolean }) {
  const section = staff ? 'admins' : 'customers';
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const [creating, setCreating] = useState(false);
  const result = useManagementReadQuery(
    `admin/${section}?page=${page}&limit=20&q=${encodeURIComponent(search)}`,
  );
  const data = result.data as { data: Person[]; total: number } | undefined;
  const profile = useManagementReadQuery(`admin/customers/${selected}`, {
    skip: !selected || staff,
  });
  const details = profile.data as Profile | undefined;
  const [write, writing] = useManagementWriteMutation();
  const [success, setSuccess] = useState('');
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{staff ? 'Admin users' : 'Customers'}</h1>
        <ExportCsv section={section} />
        {staff && <Button onClick={() => setCreating(!creating)}>Add admin user</Button>}
      </div>
      {creating && (
        <form
          className="grid gap-4 rounded-xl border bg-background p-5 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            try {
              await write({ path: 'admin/admins', body: Object.fromEntries(form) }).unwrap();
              setCreating(false);
              setSuccess('Admin user created.');
            } catch {
              /* displayed below */
            }
          }}
        >
          {['name', 'email', 'password'].map((f) => (
            <label className="space-y-2" key={f}>
              <span>{f[0].toUpperCase() + f.slice(1)}</span>
              <Input
                name={f}
                type={f === 'password' ? 'password' : f === 'email' ? 'email' : 'text'}
                minLength={f === 'password' ? 12 : 1}
                required
                autoComplete={f === 'password' ? 'new-password' : 'off'}
              />
            </label>
          ))}
          <label>
            Role
            <select name="role" className="mt-2 w-full rounded-lg border p-3">
              {roles.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <Button disabled={writing.isLoading}>Create admin user</Button>
        </form>
      )}
      <Input
        type="search"
        aria-label="Search people"
        placeholder="Search name or email"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {success && <p role="status">{success}</p>}
      {writing.error && <ErrorState error={writing.error} />}
      {result.isLoading ? (
        <LoadingSpinner />
      ) : result.error ? (
        <ErrorState error={result.error} retry={result.refetch} />
      ) : (
        data?.data.map((p) => (
          <article
            key={p.id}
            className="flex flex-wrap items-center gap-4 rounded-xl border bg-background p-5"
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{p.name}</h2>
              <p className="break-all text-sm text-muted-foreground">
                {p.email} · {p.phone}
              </p>
              <p className="text-sm">
                {p.purchases
                  ?.map((s) => `${s.orders} purchases: ${s.total} ${s.currency}`)
                  .join(' / ') || 'No purchases yet'}
              </p>
              <p className="text-xs">{p.disabledAt ? 'Blocked' : 'Active'}</p>
            </div>
            {staff ? (
              <select
                aria-label={`Role for ${p.name}`}
                value={p.role}
                disabled={writing.isLoading}
                className="rounded-lg border p-2"
                onChange={async (e) => {
                  try {
                    await write({
                      path: `admin/admins/${p.id}`,
                      method: 'PATCH',
                      body: { role: e.target.value },
                    }).unwrap();
                    setSuccess('Role updated. Existing sessions revoked.');
                  } catch {
                    /* displayed */
                  }
                }}
              >
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            ) : (
              <Button variant="outline" onClick={() => setSelected(selected === p.id ? '' : p.id)}>
                View profile and orders
              </Button>
            )}
            <Button
              variant="outline"
              disabled={writing.isLoading}
              onClick={async () => {
                try {
                  await write({
                    path: `admin/${section}/${p.id}`,
                    method: 'PATCH',
                    body: { disabled: !p.disabledAt },
                  }).unwrap();
                  setSuccess('Account status updated.');
                } catch {
                  /* displayed */
                }
              }}
            >
              {p.disabledAt ? 'Activate' : 'Block account'}
            </Button>
          </article>
        ))
      )}
      {selected && !staff && (
        <section className="space-y-3 rounded-xl border bg-background p-5">
          <h2 className="text-xl font-semibold">Customer profile and order history</h2>
          {profile.isLoading ? (
            <LoadingSpinner />
          ) : profile.error ? (
            <ErrorState error={profile.error} />
          ) : (
            details && (
              <>
                <p>{details.account?.phone}</p>
                {details.account?.addresses.map((a) => (
                  <p key={a.id}>
                    {a.line1}, {a.city}, {a.postalCode}
                  </p>
                ))}
                {details.orders.map((o) => (
                  <p key={o.id}>
                    <Link className="text-primary underline" href={`/admin/orders/${o.id}`}>
                      {o.id.slice(0, 8)}
                    </Link>{' '}
                    · {o.status} · {o.total} {o.currency}
                  </p>
                ))}
              </>
            )
          )}
        </section>
      )}
      <div className="flex items-center gap-3">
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
