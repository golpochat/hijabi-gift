'use client';

import { useEffect, useState } from 'react';
import { API } from '@/lib/api';
import { ErrorState, LoadingState, PageHeader } from '@/components/page-header';
import { DataTable, FilterTabs, JobCard, Panel, Td, Toggle } from '@/components/dashboard-ui';

type Method = {
  id: string;
  code: string;
  name: string;
  published: boolean;
  isDefault: boolean;
  feeCents?: number;
  freeOverCents?: number | null;
  publicChannel?: boolean;
  rateCents?: number;
};
type Snapshot = { fulfilment: Method[]; payments: Method[]; counties: Method[] };

function euroInput(cents: number) {
  return (cents / 100).toFixed(2);
}

function optimisticSnapshot(current: Snapshot, path: string, body: object) {
  const patch = body as { published?: boolean; isDefault?: boolean };
  const next: Snapshot = {
    fulfilment: current.fulfilment.map((row) => ({ ...row })),
    payments: current.payments.map((row) => ({ ...row })),
    counties: current.counties.map((row) => ({ ...row })),
  };
  const apply = (rows: Method[]) => {
    for (const row of rows) {
      if (!path.endsWith(row.id)) continue;
      if (patch.published !== undefined) row.published = patch.published;
      if (patch.isDefault) {
        rows.forEach((item) => {
          item.isDefault = item.id === row.id;
        });
      }
    }
  };
  if (path.includes('/fulfilment/')) apply(next.fulfilment);
  if (path.includes('/payments/')) apply(next.payments);
  if (path.includes('/counties/')) apply(next.counties);
  return next;
}

export default function AdminCheckout() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('fulfilment');

  async function load() {
    const res = await fetch(`${API}/admin/commerce`, { credentials: 'include' });
    if (!res.ok) {
      setError('Could not load checkout settings');
      return;
    }
    setError('');
    setData((await res.json()) as Snapshot);
  }

  useEffect(() => {
    void load();
  }, []);

  async function patch(path: string, body: object) {
    setError('');
    const previous = data;
    if (previous) {
      setData(optimisticSnapshot(previous, path, body));
    }
    const res = await fetch(`${API}${path}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = (await res.json()) as { message?: string };
    if (!res.ok) {
      setError(payload.message ?? 'Update failed');
      if (previous) setData(previous);
      return;
    }
    await load();
  }

  if (!data) {
    return (
      <div>
        <PageHeader title="Checkout" description="Fulfilment, county rates, and payments." />
        {error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingState label="Loading fulfilment, county rates, and payments…" />}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Checkout"
        description="Ireland delivery is the website checkout. Collect in Dublin stays on the till. Cash stays on the till. County rates are VAT-inc and locked onto the order at pay."
      />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <div className="mb-6">
        <FilterTabs
          ariaLabel="Checkout settings"
          current={tab}
          onChange={setTab}
          items={[
            { id: 'fulfilment', label: 'Fulfilment' },
            { id: 'payments', label: 'Payments' },
            { id: 'counties', label: 'County rates' },
          ]}
        />
      </div>

      {tab === 'fulfilment' ? (
      <Panel title="Fulfilment">
        <DataTable
          headers={['Method', 'Published', 'Default', 'Fee / free over']}
          cards={data.fulfilment.map((row) => (
            <JobCard key={row.id} title={row.name} meta={row.code}>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/fulfilment/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish fulfilment' : 'Publish fulfilment'}
                  showLabel={false}
                />
                <Toggle
                  checked={row.isDefault}
                  onChange={() => void patch(`/admin/commerce/fulfilment/${row.id}`, { isDefault: true })}
                  label="Set as default fulfilment"
                  showLabel={false}
                />
              </div>
              {row.code === 'COLLECTION' ? (
                <label className="mt-3 flex items-center gap-2 text-xs text-ink/60">
                  Fee €
                  <input
                    key={`${row.id}-fee-card-${row.feeCents}`}
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                    defaultValue={euroInput(row.feeCents ?? 0)}
                    onBlur={(e) =>
                      void patch(`/admin/commerce/fulfilment/${row.id}`, {
                        feeCents: Math.round(Number(e.target.value) * 100),
                      })
                    }
                  />
                </label>
              ) : (
                <label className="mt-3 flex items-center gap-2 text-xs text-ink/60">
                  Free over €
                  <input
                    key={`${row.id}-free-card-${row.freeOverCents}`}
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                    defaultValue={euroInput(row.freeOverCents ?? 0)}
                    onBlur={(e) =>
                      void patch(`/admin/commerce/fulfilment/${row.id}`, {
                        freeOverCents: Math.round(Number(e.target.value) * 100),
                      })
                    }
                  />
                </label>
              )}
            </JobCard>
          ))}
        >
          {data.fulfilment.map((row) => (
            <tr key={row.id} className="hover:bg-ink/[0.02]">
              <Td>
                {row.name}
                <span className="ml-2 text-xs text-ink/45">{row.code}</span>
                {row.code === 'COLLECTION' ? (
                  <span className="mt-1 block text-xs text-ink/45">Shown at web checkout when published. Same Dublin collection as till and WhatsApp.</span>
                ) : null}
              </Td>
              <Td>
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/fulfilment/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish fulfilment' : 'Publish fulfilment'}
                  showLabel={false}
                />
              </Td>
              <Td>
                <Toggle
                  checked={row.isDefault}
                  onChange={() => void patch(`/admin/commerce/fulfilment/${row.id}`, { isDefault: true })}
                  label="Set as default fulfilment"
                  showLabel={false}
                />
              </Td>
              <Td>
                {row.code === 'COLLECTION' ? (
                  <label className="flex items-center gap-2 text-xs text-ink/60">
                    Fee €
                    <input
                      key={`${row.id}-fee-${row.feeCents}`}
                      type="number"
                      min={0}
                      step="0.01"
                      className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                      defaultValue={euroInput(row.feeCents ?? 0)}
                      onBlur={(e) =>
                        void patch(`/admin/commerce/fulfilment/${row.id}`, {
                          feeCents: Math.round(Number(e.target.value) * 100),
                        })
                      }
                    />
                  </label>
                ) : (
                  <label className="flex items-center gap-2 text-xs text-ink/60">
                    Free over €
                    <input
                      key={`${row.id}-free-${row.freeOverCents}`}
                      type="number"
                      min={0}
                      step="0.01"
                      className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                      defaultValue={euroInput(row.freeOverCents ?? 0)}
                      onBlur={(e) =>
                        void patch(`/admin/commerce/fulfilment/${row.id}`, {
                          freeOverCents: Math.round(Number(e.target.value) * 100),
                        })
                      }
                    />
                  </label>
                )}
              </Td>
            </tr>
          ))}
        </DataTable>
      </Panel>
      ) : null}

      {tab === 'payments' ? (
      <Panel title="Payments">
        <DataTable
          headers={['Method', 'Published', 'Public', 'Default']}
          cards={data.payments.map((row) => (
            <JobCard key={row.id} title={row.name} meta={`${row.code} · ${row.publicChannel ? 'Web / app' : 'Till only'}`}>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/payments/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish payment' : 'Publish payment'}
                  showLabel={false}
                />
                <Toggle
                  checked={row.isDefault}
                  onChange={() => void patch(`/admin/commerce/payments/${row.id}`, { isDefault: true })}
                  label="Set as default payment"
                  showLabel={false}
                />
              </div>
            </JobCard>
          ))}
        >
          {data.payments.map((row) => (
            <tr key={row.id} className="hover:bg-ink/[0.02]">
              <Td>
                {row.name}
                <span className="ml-2 text-xs text-ink/45">{row.code}</span>
              </Td>
              <Td>
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/payments/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish payment' : 'Publish payment'}
                  showLabel={false}
                />
              </Td>
              <Td muted>{row.publicChannel ? 'Web / app' : 'Till only'}</Td>
              <Td>
                <Toggle
                  checked={row.isDefault}
                  onChange={() => void patch(`/admin/commerce/payments/${row.id}`, { isDefault: true })}
                  label="Set as default payment"
                  showLabel={false}
                />
              </Td>
            </tr>
          ))}
        </DataTable>
      </Panel>
      ) : null}

      {tab === 'counties' ? (
      <Panel title="County delivery rates">
        <DataTable
          headers={['County', 'Published', 'Rate']}
          cards={data.counties.map((row) => (
            <JobCard key={row.id} title={row.name}>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/counties/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish county' : 'Publish county'}
                  showLabel={false}
                />
                <label className="flex items-center gap-1 text-sm">
                  €
                  <input
                    key={`${row.id}-rate-card-${row.rateCents}`}
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                    defaultValue={euroInput(row.rateCents ?? 0)}
                    onBlur={(e) =>
                      void patch(`/admin/commerce/counties/${row.id}`, {
                        rateCents: Math.round(Number(e.target.value) * 100),
                      })
                    }
                  />
                </label>
              </div>
            </JobCard>
          ))}
        >
          {data.counties.map((row) => (
            <tr key={row.id} className="hover:bg-ink/[0.02]">
              <Td>{row.name}</Td>
              <Td>
                <Toggle
                  checked={row.published}
                  onChange={(next) => void patch(`/admin/commerce/counties/${row.id}`, { published: next })}
                  label={row.published ? 'Unpublish county' : 'Publish county'}
                  showLabel={false}
                />
              </Td>
              <Td>
                <label className="flex items-center gap-1">
                  €
                  <input
                    key={`${row.id}-rate-${row.rateCents}`}
                    type="number"
                    min={0}
                    step="0.01"
                    className="w-24 min-h-11 rounded-lg border border-ink/15 px-2 py-2.5"
                    defaultValue={euroInput(row.rateCents ?? 0)}
                    onBlur={(e) =>
                      void patch(`/admin/commerce/counties/${row.id}`, {
                        rateCents: Math.round(Number(e.target.value) * 100),
                      })
                    }
                  />
                </label>
              </Td>
            </tr>
          ))}
        </DataTable>
      </Panel>
      ) : null}
    </div>
  );
}
