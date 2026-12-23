'use client';

import { FormEvent, useMemo, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { PageHeader } from '@/components/page-header';
import { Field, PrimaryButton, SecondaryButton, Select, fieldClass } from '@/components/dashboard-ui';
import { hasPerm } from '@/lib/rbac';
import { useSession } from '@/components/session-provider';
import { chartColumnsForCategory, type SizeChartAudience, type SizeChartColumn, type SizeChartDto } from '@hijabigift/utils';

type Category = { id: string; slug: string; name: string };

function nextColumnKey(columns: SizeChartColumn[]) {
  const used = new Set(columns.map((column) => column.key));
  let index = columns.length + 1;
  let key = `measure${index}`;
  while (used.has(key)) {
    index += 1;
    key = `measure${index}`;
  }
  return key;
}

const emptyChart = (categorySlug: string, title = categorySlug): SizeChartDto => ({
  categorySlug,
  audience: 'ADULT',
  title,
  intro: '',
  guidance: '',
  measurePhoto: '',
  published: false,
  sortOrder: 20,
  columns: chartColumnsForCategory(categorySlug),
  rows: [{ size: 'S', values: {} }],
});

export default function AdminSizeCharts() {
  const { me } = useSession();
  const canWrite = hasPerm(me, 'catalog.write');
  const charts = useConsoleQuery<SizeChartDto[]>('/admin/size-charts', 'Could not load size charts');
  const categories = useConsoleQuery<Category[]>('/catalog/categories', 'Could not load categories');
  const [selectedKey, setSelectedKey] = useState('');
  const [draft, setDraft] = useState<SizeChartDto | null>(null);
  const [message, setMessage] = useState('');

  const options = useMemo(() => charts.data ?? [], [charts.data]);
  const activeKey = selectedKey || (options[0] ? `${options[0].categorySlug}:${options[0].audience}` : '');
  const active = draft ?? options.find((chart) => `${chart.categorySlug}:${chart.audience}` === activeKey) ?? null;

  function edit(chart: SizeChartDto) {
    setSelectedKey(`${chart.categorySlug}:${chart.audience}`);
    setDraft(structuredClone(chart));
    setMessage('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!active || !canWrite) return;
    const keys = active.columns.map((column) => column.key.trim());
    if (keys.some((key) => !key) || new Set(keys).size !== keys.length) {
      setMessage('Each column needs a unique key.');
      return;
    }
    const res = await fetch(`${API}/admin/size-charts`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...active,
        measurePhoto: active.measurePhoto?.trim() ? active.measurePhoto.trim() : null,
      }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setMessage(apiErrorMessage(payload, 'Could not save that chart.'));
      return;
    }
    setMessage('Size chart saved.');
    setDraft(null);
    await charts.reload();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Size charts" description="Published charts appear on the size guide and product pages." />
      <div className="flex flex-wrap gap-2">
        {options.map((chart) => (
          <button
            key={`${chart.categorySlug}-${chart.audience}`}
            type="button"
            className="rounded-full border border-ink/15 px-3 py-2 text-sm"
            onClick={() => edit(chart)}
          >
            {chart.title} · {chart.audience === 'KIDS' ? 'Kids' : 'Adult'}
            {chart.published ? '' : ' · hidden'}
          </button>
        ))}
        {canWrite ? (
          <SecondaryButton
            type="button"
            onClick={() => {
              const category = categories.data?.[0];
              setDraft(emptyChart(category?.slug ?? 'abayas', category?.name ?? 'Abayas'));
            }}
          >
            New chart
          </SecondaryButton>
        ) : null}
      </div>

      {active ? (
        <form className="space-y-4" onSubmit={(event) => void save(event)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select
                value={active.categorySlug}
                onChange={(categorySlug) => {
                  const category = categories.data?.find((row) => row.slug === categorySlug);
                  const usePreset = !active.id;
                  setDraft({
                    ...active,
                    categorySlug,
                    title: category?.name ?? active.title,
                    columns: usePreset ? chartColumnsForCategory(categorySlug) : active.columns,
                    rows: usePreset ? [{ size: 'S', values: {} }] : active.rows,
                  });
                }}
                className={fieldClass}
                options={(categories.data ?? []).map((row) => ({ value: row.slug, label: row.name }))}
              />
            </Field>
            <Field label="Audience">
              <Select
                value={active.audience}
                onChange={(audience) => setDraft({ ...active, audience: audience as SizeChartAudience })}
                className={fieldClass}
                options={[
                  { value: 'ADULT', label: 'Adult' },
                  { value: 'KIDS', label: 'Kids' },
                ]}
              />
            </Field>
            <Field label="Title">
              <input
                className={fieldClass}
                value={active.title}
                onChange={(event) => setDraft({ ...active, title: event.target.value })}
              />
            </Field>
            <Field label="Sort order">
              <input
                className={fieldClass}
                type="number"
                value={active.sortOrder ?? 0}
                onChange={(event) => setDraft({ ...active, sortOrder: Number(event.target.value) })}
              />
            </Field>
          </div>
          <Field label="Intro">
            <textarea
              className={fieldClass}
              value={active.intro ?? ''}
              onChange={(event) => setDraft({ ...active, intro: event.target.value })}
            />
          </Field>
          <Field label="Guidance">
            <textarea
              className={fieldClass}
              value={active.guidance ?? ''}
              onChange={(event) => setDraft({ ...active, guidance: event.target.value })}
            />
          </Field>
          <Field label="Measuring photo" hint="Leave blank to use the default mannequin photo.">
            <input
              className={fieldClass}
              value={active.measurePhoto ?? ''}
              onChange={(event) => setDraft({ ...active, measurePhoto: event.target.value })}
              placeholder="/how-to-measure-guide.jpg"
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(active.published)}
              onChange={(event) => setDraft({ ...active, published: event.target.checked })}
            />
            Show on the size guide
          </label>

          <div className="space-y-2">
            <p className="text-sm font-medium">Columns</p>
            {active.columns.map((column, index) => (
              <div key={`${column.key}-${index}`} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <input
                  className={fieldClass}
                  value={column.label}
                  onChange={(event) => {
                    const columns = active.columns.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, label: event.target.value } : item,
                    );
                    setDraft({ ...active, columns });
                  }}
                />
                <input
                  className={fieldClass}
                  value={column.key}
                  onChange={(event) => {
                    const nextKey = event.target.value;
                    const columns = active.columns.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, key: nextKey } : item,
                    );
                    const rows = active.rows.map((row) => {
                      if (column.key === nextKey || !(column.key in row.values)) return row;
                      const values = { ...row.values, [nextKey]: row.values[column.key] };
                      delete values[column.key];
                      return { ...row, values };
                    });
                    setDraft({ ...active, columns, rows });
                  }}
                />
                <Select
                  value={column.kind}
                  onChange={(kind) => {
                    const columns = active.columns.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, kind: kind as SizeChartColumn['kind'] } : item,
                    );
                    setDraft({ ...active, columns });
                  }}
                  className={fieldClass}
                  options={[
                    { value: 'measure', label: 'Measurement' },
                    { value: 'height', label: 'Height' },
                    { value: 'text', label: 'Text' },
                  ]}
                />
                {active.columns.length > 1 ? (
                  <SecondaryButton
                    type="button"
                    onClick={() => {
                      const removed = column.key;
                      setDraft({
                        ...active,
                        columns: active.columns.filter((_, itemIndex) => itemIndex !== index),
                        rows: active.rows.map((row) => {
                          const values = { ...row.values };
                          delete values[removed];
                          return { ...row, values };
                        }),
                      });
                    }}
                  >
                    Remove column
                  </SecondaryButton>
                ) : null}
              </div>
            ))}
            {canWrite ? (
              <SecondaryButton
                type="button"
                onClick={() =>
                  setDraft({
                    ...active,
                    columns: [
                      ...active.columns,
                      { key: nextColumnKey(active.columns), label: 'Measurement', kind: 'measure' },
                    ],
                  })
                }
              >
                Add column
              </SecondaryButton>
            ) : null}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="py-2 pr-2">Size</th>
                  {active.columns.map((column) => (
                    <th key={column.key} className="py-2 pr-2">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {active.rows.map((row, rowIndex) => (
                  <tr key={`${row.size}-${rowIndex}`}>
                    <td className="py-1 pr-2">
                      <input
                        className={fieldClass}
                        value={row.size}
                        onChange={(event) => {
                          const rows = active.rows.map((item, index) =>
                            index === rowIndex ? { ...item, size: event.target.value } : item,
                          );
                          setDraft({ ...active, rows });
                        }}
                      />
                    </td>
                    {active.columns.map((column) => (
                      <td key={column.key} className="py-1 pr-2">
                        <input
                          className={fieldClass}
                          value={String(row.values[column.key] ?? '')}
                          onChange={(event) => {
                            const raw = event.target.value;
                            const value = column.kind === 'measure' && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : raw;
                            const rows = active.rows.map((item, index) =>
                              index === rowIndex ? { ...item, values: { ...item.values, [column.key]: value } } : item,
                            );
                            setDraft({ ...active, rows });
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canWrite ? (
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                type="button"
                onClick={() =>
                  setDraft({
                    ...active,
                    rows: [...active.rows, { size: '', values: {} }],
                  })
                }
              >
                Add size
              </SecondaryButton>
              <PrimaryButton type="submit">Save chart</PrimaryButton>
            </div>
          ) : null}
          {message ? <p className="text-sm text-ink/70">{message}</p> : null}
        </form>
      ) : null}
    </div>
  );
}
