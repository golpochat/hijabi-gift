'use client';

import { FormEvent, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import {
  DataTable,
  Field,
  IconButton,
  JobCard,
  Modal,
  PrimaryButton,
  RowActions,
  SecondaryButton,
  Tabs,
  Td,
  Toggle,
  fieldClass,
} from '@/components/dashboard-ui';
import { formatEur } from '@hijabigift/utils';

type CostRow = {
  variantId: string;
  sku: string;
  title: string;
  priceCents: number;
  supplierCostCents: number | null;
  packagingCents: number;
  labelCents: number;
  freightShareCents: number;
  dutyShareCents: number;
  clearanceShareCents: number;
  importVatShareCents: number;
  landedCostCents: number | null;
  missing: string[];
  complete: boolean;
  reviewed: boolean;
  marginCents: number | null;
  maxSafeDiscountCents: number | null;
};

function euro(cents: number | null) {
  return cents == null ? '—' : formatEur(cents);
}

function centsFromEuro(raw: string) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return NaN;
  return Math.round(value * 100);
}

export default function AdminCosts() {
  const costs = useConsoleQuery<CostRow[]>('/admin/finance/costs', 'Could not load landed costs');
  const [draft, setDraft] = useState<CostRow | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [formError, setFormError] = useState('');
  const rows = costs.data ?? [];

  function openEdit(row: CostRow) {
    setFormError('');
    setReviewed(row.reviewed);
    setDraft(row);
  }

  async function saveCost(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    setFormError('');
    const form = new FormData(e.currentTarget);
    const body = {
      supplierCostCents: centsFromEuro(String(form.get('supplier') ?? '')),
      packagingCents: centsFromEuro(String(form.get('packaging') ?? '0')),
      labelCents: centsFromEuro(String(form.get('labels') ?? '0')),
      reviewed,
    };
    if ([body.supplierCostCents, body.packagingCents, body.labelCents].some((value) => Number.isNaN(value))) {
      setFormError('Enter the costs in euro.');
      return;
    }
    const res = await fetch(`${API}/admin/finance/costs/${draft.variantId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not save this cost.'));
      return;
    }
    setDraft(null);
    costs.reload();
  }

  return (
    <div>
      <PageHeader
        title="Landed cost"
        description="Supplier cost, packaging, and labels sit on the SKU. Freight, duty, and clearance come from the shipment and are not typed again here. A missing figure stays blank. It does not become zero."
      />
      <Tabs
        current="/admin/finance/costs"
        items={[
          { href: '/admin/finance', label: 'Profit' },
          { href: '/admin/finance/costs', label: 'Costs' },
          { href: '/admin/finance/shipments', label: 'Shipments' },
          { href: '/admin/finance/expenses', label: 'Expenses' },
        ]}
      />
      {formError && !draft ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {formError}
        </p>
      ) : null}
      <ConsoleSection
        loading={costs.loading}
        error={costs.error}
        onRetry={costs.reload}
        empty={rows.length === 0}
        emptyTitle="No live SKUs"
        emptyBody="Publish a style, then enter its supplier cost here."
      >
        <DataTable
          headers={['SKU', 'Landed', 'Price', 'Margin', 'Safe discount', 'Status', 'Action']}
          cards={rows.map((row) => (
            <JobCard
              key={row.variantId}
              title={row.sku}
              meta={row.title}
              actions={
                <RowActions>
                  <IconButton label="Edit cost" icon="edit" onClick={() => openEdit(row)} />
                </RowActions>
              }
            >
              <p className="text-sm">{row.complete ? formatEur(row.landedCostCents ?? 0) : row.missing.join(', ')}</p>
            </JobCard>
          ))}
        >
          {rows.map((row) => (
            <tr key={row.variantId} className="hover:bg-ink/5">
              <Td>
                {row.sku}
                <span className="mt-0.5 block text-xs text-ink/45">{row.title}</span>
              </Td>
              <Td>{euro(row.landedCostCents)}</Td>
              <Td muted>{formatEur(row.priceCents)}</Td>
              <Td muted>{euro(row.marginCents)}</Td>
              <Td muted>{euro(row.maxSafeDiscountCents)}</Td>
              <Td muted>{row.complete ? 'Reviewed' : row.missing.join(', ')}</Td>
              <Td nowrap>
                <RowActions>
                  <IconButton label="Edit cost" icon="edit" onClick={() => openEdit(row)} />
                </RowActions>
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {draft ? (
        <Modal title={`Cost for ${draft.sku}`} onClose={() => setDraft(null)}>
          {formError ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {formError}
            </p>
          ) : null}
          <p className="mb-3 text-sm text-ink/70">
            Freight {formatEur(draft.freightShareCents)}, duty {formatEur(draft.dutyShareCents)}, clearance{' '}
            {formatEur(draft.clearanceShareCents)}, import VAT in cost {formatEur(draft.importVatShareCents)}. These shares
            come from the shipment.
          </p>
          <form key={draft.variantId} onSubmit={(e) => void saveCost(e)} className="space-y-3">
            <Field label="Supplier cost (EUR)">
              <input
                name="supplier"
                required
                inputMode="decimal"
                min={0}
                step="0.01"
                defaultValue={draft.supplierCostCents != null ? (draft.supplierCostCents / 100).toFixed(2) : ''}
                className={fieldClass}
              />
            </Field>
            <Field label="Packaging (EUR)">
              <input name="packaging" inputMode="decimal" min={0} step="0.01" defaultValue={(draft.packagingCents / 100).toFixed(2)} className={fieldClass} />
            </Field>
            <Field label="Price labels (EUR)">
              <input name="labels" inputMode="decimal" min={0} step="0.01" defaultValue={(draft.labelCents / 100).toFixed(2)} className={fieldClass} />
            </Field>
            <Toggle checked={reviewed} onChange={setReviewed} label={reviewed ? 'Reviewed' : 'Not reviewed'} />
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="submit">Save cost</PrimaryButton>
              <SecondaryButton type="button" onClick={() => setDraft(null)}>
                Cancel
              </SecondaryButton>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
