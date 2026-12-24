'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { scanMatchesVariant } from '@hijabigift/utils';
import { API, apiErrorMessage } from '@/lib/api';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { DataTable, Field, JobCard, PrimaryButton, SecondaryButton, Select, Td, fieldClass } from '@/components/dashboard-ui';
import { ScanField } from '@/components/scan-field';

type Level = {
  id: string;
  variantId: string;
  locationId: string;
  onHand: number;
  reserved: number;
  variant: { sku: string; barcode: string | null; product: { title: string } };
};

type LocationRow = { id: string; code: string; name: string };

export function StocktakeDesk({ description }: { description: string }) {
  const [rows, setRows] = useState<Level[]>([]);
  const [locations, setLocations] = useState<LocationRow[]>([]);
  const [locationId, setLocationId] = useState('');
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [scan, setScan] = useState('');
  const [scanNote, setScanNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API}/admin/inventory`, { credentials: 'include' }),
      fetch(`${API}/admin/locations`, { credentials: 'include' }),
    ])
      .then(async ([inv, loc]) => {
        if (!inv.ok || !loc.ok) {
          setLoadError('Could not load stocktake rows');
          return;
        }
        setLoadError('');
        setRows((await inv.json()) as Level[]);
        setLocations((await loc.json()) as LocationRow[]);
      })
      .catch(() => setLoadError('Could not load stocktake rows'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const locationRows = useMemo(
    () => rows.filter((row) => row.locationId === locationId).sort((a, b) => a.variant.sku.localeCompare(b.variant.sku)),
    [rows, locationId],
  );

  function applyScan(code: string) {
    const needle = code.trim();
    if (!needle) return;
    if (!locationId) {
      setScanNote('');
      setError('Choose a location before scanning.');
      return;
    }
    const row = locationRows.find((item) =>
      scanMatchesVariant(needle, { sku: item.variant.sku, barcode: item.variant.barcode }),
    );
    if (!row) {
      setScanNote('');
      setError(`${needle} is not stocked at this location.`);
      return;
    }
    setCounts((prev) => {
      const current = prev[row.variantId] === undefined || prev[row.variantId] === '' ? 0 : Math.max(0, Math.floor(Number(prev[row.variantId])));
      return { ...prev, [row.variantId]: String(current + 1) };
    });
    setError('');
    setScanNote(`${row.variant.sku} counted.`);
    setScan('');
  }

  async function postCount() {
    if (!locationId) {
      setError('Choose a location before posting the count.');
      return;
    }
    const lines = locationRows
      .filter((row) => counts[row.variantId] !== undefined && counts[row.variantId] !== '')
      .map((row) => ({ variantId: row.variantId, counted: Math.floor(Number(counts[row.variantId])) }));
    if (!lines.length) {
      setError('Scan or type at least one count.');
      return;
    }
    if (lines.some((line) => !Number.isFinite(line.counted) || line.counted < 0)) {
      setError('Each count must be zero or more.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const res = await fetch(`${API}/stock/stocktake`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationId, lines }),
    });
    const payload = (await res.json().catch(() => null)) as { adjusted?: number; unchanged?: number; message?: string } | null;
    setBusy(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not post this stocktake.'));
      return;
    }
    setCounts({});
    setScanNote('');
    setNotice(
      payload?.adjusted
        ? `Posted ${payload.adjusted} adjustment${payload.adjusted === 1 ? '' : 's'}. ${payload.unchanged ?? 0} counted SKU${payload.unchanged === 1 ? '' : 's'} already matched.`
        : 'Every counted SKU already matched on-hand. Nothing changed.',
    );
    reload();
  }

  return (
    <div>
      <PageHeader title="Stocktake" description={description} />
      {error ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className="mb-4 text-sm text-moss">{notice}</p> : null}
      <div className="mb-4 max-w-sm">
        <Field label="Location">
          <Select
            value={locationId}
            onChange={(value) => {
              setLocationId(value);
              setCounts({});
              setScanNote('');
              setError('');
              setNotice('');
            }}
            options={[{ value: '', label: 'Choose a location' }, ...locations.map((row) => ({ value: row.id, label: row.name }))]}
          />
        </Field>
      </div>
      <div className="mb-4">
        <ScanField
          value={scan}
          onChange={setScan}
          onScan={applyScan}
          placeholder="Scan barcode or SKU"
          ariaLabel="Scan a stocktake SKU or barcode"
          autoFocus
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <SecondaryButton
          type="button"
          onClick={() => {
            const next: Record<string, string> = {};
            for (const row of locationRows) next[row.variantId] = '0';
            setCounts(next);
            setScanNote('Counts cleared. Scan each piece as you find it.');
          }}
        >
          Count from zero
        </SecondaryButton>
        <SecondaryButton
          type="button"
          onClick={() => {
            setCounts({});
            setScanNote('Counts cleared. Blank SKUs stay at the current on-hand.');
          }}
        >
          Clear counts
        </SecondaryButton>
      </div>
      {scanNote ? <p className="mb-4 text-sm text-ink/70">{scanNote}</p> : null}
      <ConsoleSection
        loading={loading}
        error={loadError}
        onRetry={reload}
        empty={!locationId || locationRows.length === 0}
        emptyTitle={!locationId ? 'Choose a location' : 'No stock at this location'}
        emptyBody={!locationId ? 'Pick warehouse or the Dublin shop, then scan.' : 'Transfer or receive stock here before counting.'}
      >
        <DataTable
          headers={['SKU', 'On hand', 'Reserved', 'Counted', 'Difference']}
          cards={locationRows.map((row) => {
            const counted = counts[row.variantId];
            const diff = counted === undefined || counted === '' ? null : Math.floor(Number(counted)) - row.onHand;
            return (
              <JobCard key={row.id} title={row.variant.sku} meta={row.variant.product.title}>
                <p className="mt-2 text-xs text-ink/55">
                  On hand {row.onHand} · reserved {row.reserved}
                  {diff === null ? '' : ` · difference ${diff}`}
                </p>
                <input
                  className={`${fieldClass} mt-2`}
                  inputMode="numeric"
                  value={counted ?? ''}
                  placeholder="Blank keeps on-hand"
                  aria-label={`Counted ${row.variant.sku}`}
                  onChange={(e) => setCounts((prev) => ({ ...prev, [row.variantId]: e.target.value }))}
                />
              </JobCard>
            );
          })}
        >
          {locationRows.map((row) => {
            const counted = counts[row.variantId];
            const diff = counted === undefined || counted === '' ? null : Math.floor(Number(counted)) - row.onHand;
            return (
              <tr key={row.id} className="hover:bg-ink/5">
                <Td>
                  {row.variant.sku}
                  <span className="mt-1 block text-xs text-ink/45">{row.variant.product.title}</span>
                </Td>
                <Td>{row.onHand}</Td>
                <Td>{row.reserved}</Td>
                <Td>
                  <input
                    className={fieldClass}
                    inputMode="numeric"
                    value={counted ?? ''}
                    placeholder="Blank"
                    aria-label={`Counted ${row.variant.sku}`}
                    onChange={(e) => setCounts((prev) => ({ ...prev, [row.variantId]: e.target.value }))}
                  />
                </Td>
                <Td muted>{diff === null ? '—' : String(diff)}</Td>
              </tr>
            );
          })}
        </DataTable>
        <div className="mt-4">
          <PrimaryButton type="button" disabled={busy} onClick={() => void postCount()}>
            Post count
          </PrimaryButton>
        </div>
      </ConsoleSection>
    </div>
  );
}
