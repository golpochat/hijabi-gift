'use client';

import { useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { Field, Modal, PrimaryButton, SecondaryButton, Select, fieldClass } from '@/components/dashboard-ui';

type Kind = 'styles' | 'variants';

type ImportResult = {
  created: number;
  updated: number;
  photosAdded: number;
  errors: { row: number; message: string }[];
};

async function downloadCsv(kind: Kind, template: boolean) {
  const query = new URLSearchParams({ kind, ...(template ? { template: '1' } : {}) });
  const res = await fetch(`${API}/admin/products/export?${query}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Could not download this CSV.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = kind === 'variants' ? 'product-skus.csv' : 'product-styles.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function CatalogCsvButtons({
  canWrite,
  onImported,
}: {
  canWrite: boolean;
  onImported: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>('styles');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);

  async function exportKind(next: Kind) {
    setError('');
    try {
      await downloadCsv(next, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download this CSV.');
    }
  }

  async function importFile(file: File) {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const csv = await file.text();
      const res = await fetch(`${API}/admin/products/import`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, csv }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(apiErrorMessage(payload, 'Could not import this CSV.'));
        return;
      }
      setResult(payload as ImportResult);
      onImported();
    } catch {
      setError('Could not import this CSV.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SecondaryButton type="button" onClick={() => void exportKind('styles')}>
        Export styles
      </SecondaryButton>
      <SecondaryButton type="button" onClick={() => void exportKind('variants')}>
        Export SKUs
      </SecondaryButton>
      {canWrite ? (
        <SecondaryButton
          type="button"
          onClick={() => {
            setError('');
            setResult(null);
            setOpen(true);
          }}
        >
          Import CSV
        </SecondaryButton>
      ) : null}
      {error && !open ? (
        <p className="basis-full text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {open ? (
        <Modal title="Import products" onClose={() => setOpen(false)} wide>
          <div className="space-y-4 p-5">
            <p className="text-sm text-ink/70">
              Import styles first, then SKUs. Photos can be added now with up to five URLs, or later on Photos. New styles
              stay unpublished unless the published column is true. Stock quantities stay on Receive and Inventory.
            </p>
            <Field label="File type">
              <Select
                className={fieldClass}
                value={kind}
                onChange={(value) => setKind(value as Kind)}
                options={[
                  { value: 'styles', label: 'Styles, with optional photo URLs' },
                  { value: 'variants', label: 'SKUs with size and colour' },
                ]}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton type="button" onClick={() => void downloadCsv(kind, true)}>
                Download template
              </SecondaryButton>
            </div>
            <Field label="CSV file" hint="Use the exported file or the template. Excel is fine after Save as CSV.">
              <input
                className={fieldClass}
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void importFile(file);
                }}
              />
            </Field>
            {busy ? <p className="text-sm text-ink/70">Importing…</p> : null}
            {error ? (
              <p className="text-sm text-red-700" role="alert">
                {error}
              </p>
            ) : null}
            {result ? (
              <div className="space-y-2 text-sm">
                <p>
                  Created {result.created}. Updated {result.updated}. Photos added {result.photosAdded}.
                </p>
                {result.errors.length ? (
                  <ul className="list-disc space-y-1 pl-5 text-red-700">
                    {result.errors.slice(0, 12).map((item) => (
                      <li key={`${item.row}-${item.message}`}>
                        Row {item.row}: {item.message}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Every row imported.</p>
                )}
              </div>
            ) : null}
            <div className="flex justify-end">
              <PrimaryButton type="button" onClick={() => setOpen(false)}>
                Done
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
