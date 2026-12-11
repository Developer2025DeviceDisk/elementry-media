'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RichContent } from '@/components/common/rich-content';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
import { apiErrorMessage } from '@/lib/api/errors';
import {
  useManagementListQuery,
  useManagementWriteMutation,
  useUploadImageMutation,
  type ManagementRecord,
} from '@/store/api/managementApi';
import { defaultFields, managementFields, managementTitles, type Field } from './management-fields';

function Fields({
  fields,
  values,
  change,
  prefix = 'record',
}: {
  fields: Field[];
  values: Record<string, unknown>;
  change: (values: Record<string, unknown>) => void;
  prefix?: string;
}) {
  const [upload, uploading] = useUploadImageMutation();
  const [failure, setFailure] = useState('');
  async function imageFile(file: File, field: Field) {
    setFailure('');
    try {
      if (
        file.size > 5 * 1024 * 1024 ||
        !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
      )
        throw new Error('Choose a PNG, JPEG or WebP image up to 5 MB.');
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const result = await upload({ name: file.name, mime: file.type, base64 }).unwrap();
      change({
        ...values,
        [field.key]:
          field.type === 'lines'
            ? [
                ...(Array.isArray(values[field.key]) ? (values[field.key] as string[]) : []),
                result.url,
              ]
            : result.url,
      });
    } catch (e) {
      setFailure(e instanceof Error ? e.message : apiErrorMessage(e));
    }
  }
  return (
    <div className="grid min-w-0 gap-5 sm:grid-cols-2">
      {fields.map((field) => {
        const id = `${prefix}-${field.key}`;
        const value =
          values[field.key] ?? field.initial ?? (field.type === 'checkbox' ? false : '');
        const set = (next: unknown) => change({ ...values, [field.key]: next });
        if (field.type === 'object')
          return (
            <fieldset key={id} className="min-w-0 rounded-xl border p-4 sm:col-span-2">
              <legend className="px-2 font-medium">{field.label}</legend>
              <Fields
                prefix={id}
                fields={field.fields ?? []}
                values={(value || {}) as Record<string, unknown>}
                change={set}
              />
            </fieldset>
          );
        if (field.type === 'array') {
          const rows = Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
          return (
            <fieldset key={id} className="min-w-0 space-y-4 rounded-xl border p-4 sm:col-span-2">
              <legend className="px-2 font-medium">{field.label}</legend>
              {rows.map((row, i) => (
                <div key={i} className="space-y-3 rounded-lg bg-surface p-4">
                  <Fields
                    fields={field.fields ?? []}
                    values={row}
                    prefix={`${id}-${i}`}
                    change={(next) => set(rows.map((r, index) => (index === i ? next : r)))}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={i === 0}
                      onClick={() => {
                        const next = [...rows];
                        [next[i - 1], next[i]] = [next[i], next[i - 1]];
                        set(next);
                      }}
                    >
                      Move up
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={i === rows.length - 1}
                      onClick={() => {
                        const next = [...rows];
                        [next[i + 1], next[i]] = [next[i], next[i + 1]];
                        set(next);
                      }}
                    >
                      Move down
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => set(rows.filter((_, index) => index !== i))}
                    >
                      Remove item {i + 1}
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const row = defaultFields(field.fields ?? []);
                  if (Object.hasOwn(row, 'id') && field.key === 'variants')
                    row.id = crypto.randomUUID();
                  set([...rows, row]);
                }}
              >
                Add {field.label.toLowerCase()} item
              </Button>
            </fieldset>
          );
        }
        return (
          <div
            key={id}
            className={`min-w-0 ${['textarea', 'richtext', 'lines'].includes(field.type ?? '') ? 'sm:col-span-2' : ''}`}
          >
            <label htmlFor={id} className="mb-2 block text-sm font-medium">
              {field.label}
            </label>
            {field.type === 'checkbox' ? (
              <input
                id={id}
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => set(e.target.checked)}
              />
            ) : field.type === 'select' ? (
              <select
                id={id}
                className="w-full rounded-lg border bg-background p-3"
                value={String(value)}
                onChange={(e) => set(e.target.value)}
              >
                {field.options?.map((o) => (
                  <option value={o} key={o}>
                    {o || 'None'}
                  </option>
                ))}
              </select>
            ) : ['textarea', 'richtext', 'lines'].includes(field.type ?? '') ? (
              <>
                {field.type === 'richtext' && (
                  <div
                    className="mb-2 flex flex-wrap gap-2"
                    role="toolbar"
                    aria-label={`${field.label} formatting`}
                  >
                    {[
                      ['Heading', '\n## Heading\n'],
                      ['Bold', '**Bold text**'],
                      ['Italic', '*Italic text*'],
                      ['Link', '[Link text](/products)'],
                      ['List', '\n- List item\n'],
                    ].map(([label, insert]) => (
                      <Button
                        key={label}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => set(String(value) + insert)}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                )}
                <textarea
                  id={id}
                  rows={field.type === 'richtext' ? 10 : 4}
                  className="w-full rounded-lg border bg-background p-3"
                  value={Array.isArray(value) ? value.join('\n') : String(value)}
                  onChange={(e) =>
                    set(field.type === 'lines' ? e.target.value.split('\n') : e.target.value)
                  }
                />
                {field.type === 'richtext' && (
                  <details className="mt-2 rounded-lg border p-4">
                    <summary className="cursor-pointer font-medium">Preview</summary>
                    <RichContent content={String(value)} />
                  </details>
                )}
              </>
            ) : (
              <Input
                id={id}
                type={
                  field.type === 'number'
                    ? 'number'
                    : field.type === 'password'
                      ? 'password'
                      : 'text'
                }
                step={field.key === 'taxPercent' ? 'any' : '1'}
                value={String(value)}
                onChange={(e) =>
                  set(field.type === 'number' ? Number(e.target.value) : e.target.value)
                }
              />
            )}
            {(field.type === 'image' || field.key === 'images') && (
              <div className="mt-2 space-y-2">
                <label className="block text-sm">
                  Upload image
                  <input
                    className="mt-1 block max-w-full text-sm"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploading.isLoading}
                    onChange={(e) => {
                      if (e.target.files?.[0]) void imageFile(e.target.files[0], field);
                      e.target.value = '';
                    }}
                  />
                </label>
                {field.type === 'image' && value && (
                  <a
                    href={String(value)}
                    className="text-sm text-primary underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    View image
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
      {uploading.isLoading && <p role="status">Uploading image…</p>}
      {failure && (
        <p role="alert" className="text-destructive sm:col-span-2">
          {failure}
        </p>
      )}
    </div>
  );
}
function clean(fields: Field[], values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((f) => [
      f.key,
      f.type === 'lines'
        ? ((values[f.key] as string[]) ?? []).map((v) => v.trim()).filter(Boolean)
        : f.type === 'object'
          ? clean(f.fields ?? [], (values[f.key] as Record<string, unknown>) ?? {})
          : f.type === 'array'
            ? ((values[f.key] as Record<string, unknown>[]) ?? []).map((v) =>
                clean(f.fields ?? [], v),
              )
            : (values[f.key] ??
              f.initial ??
              (f.type === 'checkbox' ? false : f.type === 'number' ? 0 : (f.options?.[0] ?? ''))),
    ]),
  );
}
export function RecordEditor({
  section,
  record,
  onDone,
}: {
  section: string;
  record?: Record<string, unknown>;
  onDone: (saved?: boolean) => void;
}) {
  const fields = managementFields[section];
  const [values, setValues] = useState<Record<string, unknown>>({
    ...defaultFields(fields),
    ...record,
  });
  const [write, writing] = useManagementWriteMutation();
  const [error, setError] = useState('');
  return (
    <form
      className="mb-8 space-y-6 rounded-xl border bg-background p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        try {
          const body = clean(fields, values);
          await write({
            path: `admin/${section}${record?.id ? `/${encodeURIComponent(String(record.id))}` : ''}`,
            method: record?.id ? 'PATCH' : 'POST',
            body,
          }).unwrap();
          onDone(true);
        } catch (e) {
          const issues =
            e &&
            typeof e === 'object' &&
            'data' in e &&
            e.data &&
            typeof e.data === 'object' &&
            'validationIssues' in e.data &&
            Array.isArray(e.data.validationIssues)
              ? (e.data.validationIssues as { field: string; message: string }[])
              : [];
          setError(
            issues.length
              ? issues.map((i) => `${i.field}: ${i.message}`).join('; ')
              : apiErrorMessage(e),
          );
        }
      }}
    >
      <h2 className="text-xl font-semibold">
        {record?.id ? 'Edit' : 'Create'} {managementTitles[section]?.toLowerCase()}
      </h2>
      {Boolean(record?.id) && (
        <p className="break-all text-xs text-muted-foreground">ID: {String(record?.id)}</p>
      )}
      <Fields fields={fields} values={values} change={setValues} />
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button disabled={writing.isLoading}>
          {writing.isLoading ? 'Saving…' : 'Save changes'}
        </Button>
        <Button type="button" variant="outline" onClick={() => onDone(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
export function Management({ section }: { section: string }) {
  const { data, isLoading, error, refetch } = useManagementListQuery(section, {
    refetchOnMountOrArgChange: true,
  });
  const [write, writing] = useManagementWriteMutation();
  const [editing, setEditing] = useState<ManagementRecord | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const rows = (data ?? []).filter((r) =>
    `${r.name ?? ''} ${r.slug ?? ''} ${r.code ?? ''}`.toLowerCase().includes(search.toLowerCase()),
  );
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">{managementTitles[section]}</h1>
        <Button
          onClick={() => {
            setMessage('');
            setEditing(section === 'settings' && data?.[0] ? data[0] : 'new');
          }}
        >
          {section === 'settings' ? 'Edit settings' : 'Add new'}
        </Button>
      </div>
      {['sections', 'banners'].includes(section) && (
        <p className="text-sm text-muted-foreground">
          The first enabled banner or section switches the homepage to managed content. Existing
          sections are not imported automatically. Prepare new content while hidden, then enable it
          when ready. Published sections appear in display order.
        </p>
      )}
      {message && (
        <p role="status" className="rounded-lg border bg-accent p-3">
          {message}
        </p>
      )}
      {editing && (
        <RecordEditor
          key={editing === 'new' ? 'new' : editing.id}
          section={section}
          record={editing === 'new' ? undefined : editing}
          onDone={(saved) => {
            setEditing(null);
            setMessage(saved ? 'Changes saved.' : '');
          }}
        />
      )}
      <Input
        type="search"
        aria-label="Search records"
        placeholder="Search by name, slug or code"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {writing.error && <ErrorState error={writing.error} />}
      <div className="space-y-3">
        {rows.slice((page - 1) * 20, page * 20).map((row) => (
          <article
            key={row.id}
            className="flex min-w-0 flex-wrap items-center gap-4 rounded-xl border bg-background p-5"
          >
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-semibold">
                {String(row.name ?? row.code ?? row.heading ?? row.id)}
              </h2>
              <p className="break-all text-xs text-muted-foreground">
                {String(row.slug ?? row.id)} ·{' '}
                {row.active === false ? 'Hidden / disabled' : 'Enabled'}
                {row.sortOrder !== undefined ? ` · Order ${row.sortOrder}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMessage('');
                  setEditing(row);
                }}
              >
                Edit
              </Button>
              {section !== 'settings' && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={writing.isLoading}
                  onClick={async () => {
                    if (!window.confirm(`Delete ${String(row.name ?? row.code ?? 'this record')}?`))
                      return;
                    try {
                      await write({
                        path: `admin/${section}/${encodeURIComponent(row.id)}`,
                        method: 'DELETE',
                      }).unwrap();
                      setMessage('Record deleted.');
                    } catch {
                      /* mutation error is rendered */
                    }
                  }}
                >
                  Delete
                </Button>
              )}
            </div>
          </article>
        ))}
        {!rows.length && (
          <p className="rounded-xl border p-6 text-muted-foreground">No records yet.</p>
        )}
      </div>
      <div className="flex items-center gap-4">
        <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <span>Page {page}</span>
        <Button
          variant="outline"
          disabled={page * 20 >= rows.length}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
