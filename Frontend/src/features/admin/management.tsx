'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RichContent } from '@/components/common/rich-content';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
import { apiErrorMessage, productErrorMessage } from '@/lib/api/errors';
import {
  useManagementListQuery,
  useManagementWriteMutation,
  useUploadMediaMutation,
  type ManagementRecord,
} from '@/store/api/managementApi';
import { defaultFields, managementFields, managementTitles, type Field } from './management-fields';
import { useGetProductOptionsQuery } from '@/store/api/adminApi';
import { ProductPicker } from './product-picker';
const UploadContext = createContext<(busy: boolean) => void>(() => {});
const rankRows = (rows: Record<string, unknown>[]) =>
  rows.map((row, index) => (Object.hasOwn(row, 'sortOrder') ? { ...row, sortOrder: index } : row));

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
  const [upload, uploading] = useUploadMediaMutation();
  const [failure, setFailure] = useState('');
  const onUpload = useContext(UploadContext);
  async function imageFiles(files: File[], field: Field) {
    setFailure('');
    onUpload(true);
    try {
      const current = Array.isArray(values[field.key]) ? (values[field.key] as string[]) : [];
      if (field.key === 'images' && current.length + files.length > 20)
        throw new Error('A product can have up to 20 images.');
      for (const file of files) {
        const video = field.type === 'video';
        if (
          file.size > (video ? 64 : 5) * 1024 * 1024 ||
          !(
            video ? ['video/mp4', 'video/webm'] : ['image/png', 'image/jpeg', 'image/webp']
          ).includes(file.type)
        )
          throw new Error(
            video
              ? 'Choose an MP4 or WebM video up to 64 MB.'
              : 'Choose PNG, JPEG or WebP images up to 5 MB each.',
          );
      }
      const urls = [...current];
      for (const file of files) {
        const result = await upload(file).unwrap();
        urls.push(result.url);
        change({ ...values, [field.key]: field.key === 'images' ? [...urls] : result.url });
      }
    } catch (e) {
      setFailure(e instanceof Error ? e.message : apiErrorMessage(e));
    } finally {
      onUpload(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-5 sm:grid-cols-2">
      {fields.map((field) => {
        const id = `${prefix}-${field.key}`;
        const value =
          values[field.key] ?? field.initial ?? (field.type === 'checkbox' ? false : '');
        const set = (next: unknown) =>
          change({
            ...values,
            [field.key]: next,
            ...(field.key === 'category' && Object.hasOwn(values, 'subcategory')
              ? { subcategory: '' }
              : {}),
            ...(field.key === 'status' && Object.hasOwn(values, 'active')
              ? { active: next === 'active' }
              : {}),
            ...(field.key === 'active' &&
            ['active', 'draft', 'inactive'].includes(String(values.status))
              ? { status: next ? 'active' : 'inactive' }
              : {}),
          });
        if (field.type === 'products')
          return (
            <fieldset key={id} className="min-w-0 rounded-xl border p-4 sm:col-span-2">
              <legend className="px-2 font-medium">{field.label}</legend>
              <ProductPicker
                value={Array.isArray(value) ? (value as string[]) : []}
                change={set}
                excludeId={String(values.id ?? '')}
              />
            </fieldset>
          );
        if (field.type === 'choices')
          return (
            <fieldset key={id} className="rounded-xl border p-4 sm:col-span-2">
              <legend className="px-2 font-medium">{field.label}</legend>
              <div className="flex flex-wrap gap-5">
                {field.options?.map((option) => (
                  <label key={option} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={Array.isArray(value) && value.includes(option)}
                      onChange={(e) =>
                        set(
                          e.target.checked
                            ? [...(Array.isArray(value) ? value : []), option]
                            : (Array.isArray(value) ? value : []).filter((v) => v !== option),
                        )
                      }
                    />
                    {field.optionLabels?.[option] ?? option}
                  </label>
                ))}
              </div>
            </fieldset>
          );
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
          const rows = Array.isArray(value)
            ? [...(value as Record<string, unknown>[])].sort(
                (a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0),
              )
            : [];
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
                        set(rankRows(next));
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
                        set(rankRows(next));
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
                  if (Object.hasOwn(row, 'sortOrder'))
                    row.sortOrder = Math.max(-1, ...rows.map((r) => Number(r.sortOrder ?? 0))) + 1;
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
            {field.key === 'stock' &&
              prefix === 'record' &&
              Array.isArray(values.variants) &&
              values.variants.length > 0 && (
                <p className="mb-2 text-xs text-muted-foreground">
                  With variations, total stock is calculated from their individual stock quantities
                  when saved.
                </p>
              )}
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
                required={field.required}
                className="w-full rounded-lg border bg-background p-3"
                value={String(value)}
                onChange={(e) => set(e.target.value)}
              >
                {field.options?.map((o) => (
                  <option value={o} key={o}>
                    {field.optionLabels?.[o] ?? (o || 'None')}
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
            {(field.type === 'image' || field.type === 'video' || field.key === 'images') && (
              <div className="mt-2 space-y-2">
                <label className="block text-sm">
                  {field.type === 'video' ? 'Upload video' : 'Upload image'}
                  <input
                    className="mt-1 block max-w-full text-sm"
                    type="file"
                    accept={
                      field.type === 'video'
                        ? 'video/mp4,video/webm'
                        : 'image/png,image/jpeg,image/webp'
                    }
                    multiple={field.key === 'images'}
                    disabled={uploading.isLoading}
                    onChange={(e) => {
                      if (e.target.files?.length)
                        void imageFiles(Array.from(e.target.files), field);
                      e.target.value = '';
                    }}
                  />
                </label>
                {(field.type === 'image' || field.key === 'images') && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {(Array.isArray(value) ? value : value ? [value] : [])
                      .filter(Boolean)
                      .map((src, index, images) => (
                        <div key={`${src}-${index}`} className="min-w-0 rounded-lg border p-2">
                          <img
                            src={String(src)}
                            alt={`Preview ${index + 1}`}
                            className="h-28 w-full object-contain"
                          />
                          {field.key === 'images' && (
                            <p className="my-2 text-xs">
                              {index === 0 ? 'Main image' : `Gallery image ${index + 1}`}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1">
                            {field.key === 'images' && index > 0 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const next = [...images];
                                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                  set(next);
                                }}
                              >
                                Move up
                              </Button>
                            )}
                            {field.key === 'images' && index < images.length - 1 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const next = [...images];
                                  [next[index + 1], next[index]] = [next[index], next[index + 1]];
                                  set(next);
                                }}
                              >
                                Move down
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                set(
                                  field.key === 'images'
                                    ? images.filter((_, i) => i !== index)
                                    : '',
                                )
                              }
                            >
                              Remove image {index + 1}
                            </Button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
                {field.type === 'video' && String(value).startsWith('/media/') && (
                  <video
                    src={String(value)}
                    controls
                    preload="metadata"
                    className="max-h-60 w-full rounded-lg"
                  />
                )}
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
      {uploading.isLoading && <p role="status">Uploading media…</p>}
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
      f.type === 'choices' || f.type === 'products'
        ? (values[f.key] ?? [])
        : f.type === 'lines'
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
  onDone: (saved?: boolean, record?: ManagementRecord) => void;
}) {
  const categories = useManagementListQuery('categories', { skip: section !== 'categories' });
  const pages = useManagementListQuery('pages', { skip: section !== 'sections' });
  const productOptions = useGetProductOptionsQuery(undefined, { skip: section !== 'products' });
  const [values, setValues] = useState<Record<string, unknown>>({
    ...defaultFields(managementFields[section]),
    ...record,
    ...(section === 'products'
      ? { status: record?.status ?? (record?.active === false ? 'inactive' : 'active') }
      : {}),
    ...(section === 'sections' &&
    record?.videoSource === undefined &&
    Array.isArray(record?.videos) &&
    record.videos.length
      ? { videoSource: 'inline' }
      : {}),
  });
  const productCategories = productOptions.data?.categories ?? [];
  const root = productCategories.find((c) => c.slug === values.category);
  const descendants = productCategories.filter((c) => {
    let node = c;
    const seen = new Set<string>();
    while (node.parentId && !seen.has(node.id)) {
      seen.add(node.id);
      if (node.parentId === root?.id) return true;
      const parent = productCategories.find((p) => p.id === node.parentId);
      if (!parent) return false;
      node = parent;
    }
    return false;
  });
  const fields = managementFields[section]
    .filter((field) => !(section === 'sections' && values.sourcePageId && field.key === 'content'))
    .map((field) =>
      section === 'products' && ['brand', 'category', 'subcategory'].includes(field.key)
        ? {
            ...field,
            type: 'select' as const,
            required: field.key === 'category' && values.status === 'active',
            options: [
              ...new Set([
                '',
                ...(field.key === 'brand'
                  ? (productOptions.data?.brands ?? []).map((b) => b.name)
                  : (field.key === 'subcategory'
                      ? descendants
                      : productCategories.filter((c) => !c.parentId)
                    ).map((c) => c.slug)),
                ...(values[field.key] ? [String(values[field.key])] : []),
              ]),
            ],
            optionLabels:
              field.key === 'brand'
                ? undefined
                : Object.fromEntries([
                    ['', field.key === 'category' ? 'Choose a category' : 'None'],
                    ...productCategories.map((c) => [
                      c.slug,
                      c.name + (c.active === false ? ' (hidden)' : ''),
                    ]),
                  ]),
          }
        : section === 'categories' && field.key === 'parentId'
          ? {
              ...field,
              type: 'select' as const,
              options: [
                '',
                ...(categories.data ?? []).filter((r) => r.id !== record?.id).map((r) => r.id),
              ],
              optionLabels: Object.fromEntries(
                (categories.data ?? []).map((r) => [r.id, String(r.name)]),
              ),
            }
          : section === 'sections' && field.key === 'sourcePageId'
            ? {
                ...field,
                type: 'select' as const,
                options: [
                  ...new Set([
                    '',
                    ...(pages.data ?? []).map((p) => p.id),
                    ...(values.sourcePageId ? [String(values.sourcePageId)] : []),
                  ]),
                ],
                optionLabels: {
                  '': "Use this section's own content",
                  ...Object.fromEntries((pages.data ?? []).map((p) => [p.id, String(p.name)])),
                },
              }
            : field,
    );
  const [write, writing] = useManagementWriteMutation();
  const [uploads, setUploads] = useState(0);
  const uploadBusy = useCallback(
    (busy: boolean) => setUploads((count) => Math.max(0, count + (busy ? 1 : -1))),
    [],
  );
  const [error, setError] = useState('');
  return (
    <UploadContext.Provider value={uploadBusy}>
      <form
        className="mb-8 space-y-6 rounded-xl border bg-background p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (uploads > 0) return;
          setError('');
          try {
            const body = clean(fields, values);
            const saved = await write({
              path: `admin/${section}${record?.id ? `/${encodeURIComponent(String(record.id))}` : ''}`,
              method: record?.id ? 'PATCH' : 'POST',
              body,
              ...(section === 'products' && record?.updatedAt
                ? { expectedVersion: String(record.updatedAt) }
                : {}),
            }).unwrap();
            onDone(true, saved);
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
                : section === 'products'
                  ? productErrorMessage(e)
                  : apiErrorMessage(e),
            );
          }
        }}
      >
        <h2 className="text-xl font-semibold">
          {record?.id ? 'Edit' : 'Create'} {managementTitles[section]?.toLowerCase()}
        </h2>
        {section === 'products' && productOptions.error && (
          <ErrorState error={productOptions.error} retry={productOptions.refetch} />
        )}
        {section === 'products' && (
          <p role="status" className="rounded-lg border bg-surface p-3 text-sm">
            {values.status === 'active'
              ? 'Saving publishes this product to the website and its selected category. Open website tabs check for updates every 10 seconds.'
              : 'This product is hidden from the website. Choose Active — published to display it in its selected category.'}
            {root?.active === false &&
              ' The selected category is hidden. Enable it in Categories to make its category page available.'}
            {!productOptions.isLoading &&
              !productOptions.error &&
              !productCategories.length &&
              ' Create a category in Categories before publishing a product.'}
          </p>
        )}
        {Boolean(record?.id) && (
          <p className="break-all text-xs text-muted-foreground">ID: {String(record?.id)}</p>
        )}
        {section === 'sections' && Boolean(values.sourcePageId) && (
          <p className="text-sm text-muted-foreground">
            This section uses the selected page’s content. Edit that page to update both locations,
            or choose this section’s own content to write a separate version.
          </p>
        )}
        <fieldset
          disabled={
            uploads > 0 ||
            writing.isLoading ||
            (section === 'products' && (productOptions.isLoading || !!productOptions.error))
          }
        >
          <Fields fields={fields} values={values} change={setValues} />
        </fieldset>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button
            disabled={
              writing.isLoading ||
              uploads > 0 ||
              (section === 'products' && (productOptions.isLoading || !!productOptions.error))
            }
          >
            {writing.isLoading ? 'Saving…' : 'Save changes'}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={uploads > 0}
            onClick={() => onDone(false)}
          >
            Cancel
          </Button>
        </div>
      </form>
    </UploadContext.Provider>
  );
}
export function Management({ section }: { section: string }) {
  const {
    currentData: data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useManagementListQuery(section, {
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
  if (isLoading || (isFetching && !data)) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">{managementTitles[section]}</h1>
        <Button
          disabled={isFetching}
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
          Existing website content is available below. Prepare new content while hidden, then enable
          it when ready. Published records appear in display order; saving updates the website.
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
                disabled={isFetching}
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
                  disabled={writing.isLoading || isFetching}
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
