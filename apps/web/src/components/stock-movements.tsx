'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { DataTable, Field, FilterTabs, JobCard, SecondaryButton, Select, Td } from '@/components/dashboard-ui';
import { ScanField } from '@/components/scan-field';

type Movement = {
  id: string;
  type: string;
  quantity: number;
  channel: string | null;
  refId: string | null;
  note: string | null;
  createdAt: string;
  sku: string;
  title: string;
  locationCode: string;
  locationName: string;
};

type LocationRow = { id: string; code: string; name: string };

const TYPE_TABS = [
  { id: 'CHANGES', label: 'Stock changes' },
  { id: 'ALL', label: 'All' },
  { id: 'RECEIVE', label: 'Receive' },
  { id: 'SALE', label: 'Sale' },
  { id: 'ADJUST', label: 'Adjust' },
  { id: 'TRANSFER_OUT', label: 'Transfer out' },
  { id: 'TRANSFER_IN', label: 'Transfer in' },
  { id: 'RETURN', label: 'Return' },
];

function when(value: string) {
  return new Date(value).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'short' });
}

export function StockMovements({ description }: { description: string }) {
  const [rows, setRows] = useState<Movement[]>([]);
  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sku, setSku] = useState('');
  const [tab, setTab] = useState('CHANGES');
  const [locationId, setLocationId] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const queryPath = useMemo(() => {
    const params = new URLSearchParams();
    if (sku.trim()) params.set('sku', sku.trim());
    if (locationId) params.set('locationId', locationId);
    if (tab === 'CHANGES') params.set('changes', '1');
    else if (tab !== 'ALL') params.set('type', tab);
    if (cursor) params.set('cursor', cursor);
    params.set('limit', '50');
    return `/stock/movements?${params.toString()}`;
  }, [sku, tab, locationId, cursor]);

  const load = useCallback(
    (append: boolean) => {
      setLoading(true);
      fetch(`${API}${queryPath}`, { credentials: 'include' })
        .then(async (res) => {
          const payload = (await res.json().catch(() => null)) as { items?: Movement[]; nextCursor?: string | null; message?: string } | null;
          if (!res.ok) {
            setError(apiErrorMessage(payload, 'Could not load stock movements.'));
            return;
          }
          setError('');
          setRows((prev) => (append ? [...prev, ...(payload?.items ?? [])] : payload?.items ?? []));
          setNextCursor(payload?.nextCursor ?? null);
        })
        .catch(() => setError('Could not load stock movements.'))
        .finally(() => setLoading(false));
    },
    [queryPath],
  );

  useEffect(() => {
    fetch(`${API}/admin/locations`, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) return;
        setLocations((await res.json()) as LocationRow[]);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    load(Boolean(cursor));
  }, [cursor, load]);

  function resetAndSearch(nextSku: string) {
    setCursor(null);
    setSku(nextSku);
  }

  return (
    <div>
      <PageHeader title="Stock movements" description={description} />
      <div className="mb-4">
        <ScanField
          value={sku}
          onChange={(value) => {
            setCursor(null);
            setSku(value);
          }}
          onScan={resetAndSearch}
          placeholder="Scan or search SKU"
          ariaLabel="Scan or search a SKU"
        />
      </div>
      <div className="mb-4">
        <FilterTabs
          ariaLabel="Movement type"
          current={tab}
          onChange={(value) => {
            setCursor(null);
            setTab(value);
          }}
          items={TYPE_TABS}
        />
      </div>
      <div className="mb-6 max-w-sm">
        <Field label="Location">
          <Select
            value={locationId}
            onChange={(value) => {
              setCursor(null);
              setLocationId(value);
            }}
            options={[{ value: '', label: 'All locations' }, ...locations.map((row) => ({ value: row.id, label: row.name }))]}
          />
        </Field>
      </div>
      <ConsoleSection loading={loading && rows.length === 0} error={error} onRetry={() => load(false)} empty={rows.length === 0} emptyTitle="No movements" emptyBody="Receives, sales, transfers, and adjustments appear here.">
        <DataTable
          headers={['When', 'SKU', 'Type', 'Qty', 'Location', 'Note']}
          cards={rows.map((row) => (
            <JobCard key={row.id} title={row.sku} meta={`${when(row.createdAt)} · ${row.type.replaceAll('_', ' ')}`}>
              <p className="mt-2 text-xs text-ink/55">
                {row.title} · {row.quantity} · {row.locationName}
                {row.note ? ` · ${row.note}` : ''}
              </p>
            </JobCard>
          ))}
        >
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-ink/5">
              <Td>{when(row.createdAt)}</Td>
              <Td>
                {row.sku}
                <span className="mt-1 block text-xs text-ink/45">{row.title}</span>
              </Td>
              <Td>{row.type.replaceAll('_', ' ')}</Td>
              <Td>{row.quantity}</Td>
              <Td>{row.locationName}</Td>
              <Td muted>{row.note || row.channel || '—'}</Td>
            </tr>
          ))}
        </DataTable>
        {nextCursor ? (
          <div className="mt-4">
            <SecondaryButton type="button" onClick={() => setCursor(nextCursor)}>
              More movements
            </SecondaryButton>
          </div>
        ) : null}
      </ConsoleSection>
    </div>
  );
}
