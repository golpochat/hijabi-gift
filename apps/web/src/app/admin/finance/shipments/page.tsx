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
  Select,
  Tabs,
  Td,
  fieldClass,
} from '@/components/dashboard-ui';
import { formatEur } from '@hijabigift/utils';

type Shipment = {
  id: string;
  status: string;
  tracking: string | null;
  supplier: string;
  monthBucket: string;
  receivedUnits: number;
  freightCents: number | null;
  dutyCents: number | null;
  clearanceCents: number | null;
  importVatCents: number | null;
  importVatTreatment: 'IN_COST' | 'RECLAIMABLE' | 'REVIEW';
  allocationBasis: 'QUANTITY' | 'VALUE';
  costsSavedAt: string | null;
  allocatedAt: string | null;
};

function centsFromEuro(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) return NaN;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return NaN;
  return Math.round(value * 100);
}

function euroInput(cents: number | null) {
  return cents == null ? '' : (cents / 100).toFixed(2);
}

export default function AdminShipments() {
  const shipments = useConsoleQuery<Shipment[]>('/admin/finance/shipments', 'Could not load shipments');
  const [draft, setDraft] = useState<Shipment | null>(null);
  const [basis, setBasis] = useState<'QUANTITY' | 'VALUE'>('QUANTITY');
  const [vatTreatment, setVatTreatment] = useState<Shipment['importVatTreatment']>('IN_COST');
  const [formError, setFormError] = useState('');
  const rows = shipments.data ?? [];

  function openEdit(row: Shipment) {
    setFormError('');
    setBasis(row.allocationBasis);
    setVatTreatment(row.importVatTreatment);
    setDraft(row);
  }

  async function saveCosts(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    setFormError('');
    const form = new FormData(e.currentTarget);
    const body = {
      freightCents: centsFromEuro(String(form.get('freight') ?? '')),
      dutyCents: centsFromEuro(String(form.get('duty') ?? '')),
      clearanceCents: centsFromEuro(String(form.get('clearance') ?? '')),
      importVatCents: centsFromEuro(String(form.get('importVat') ?? '')),
      importVatTreatment: vatTreatment,
      allocationBasis: basis,
    };
    if ([body.freightCents, body.dutyCents, body.clearanceCents, body.importVatCents].some((value) => Number.isNaN(value))) {
      setFormError('Enter each shipment cost in euro. Type 0 if that charge does not apply.');
      return;
    }
    const res = await fetch(`${API}/admin/finance/shipments/${draft.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not save these shipment costs.'));
      return;
    }
    setDraft(null);
    shipments.reload();
  }

  return (
    <div>
      <PageHeader
        title="Shipment costs"
        description="Enter freight, duty, and clearance once on the inbound shipment. The shares are spread across received units. Do not type those shares again on the product. A blank charge stays missing. Type 0 only when that charge does not apply."
      />
      <Tabs
        current="/admin/finance/shipments"
        items={[
          { href: '/admin/finance', label: 'Profit' },
          { href: '/admin/finance/costs', label: 'Costs' },
          { href: '/admin/finance/shipments', label: 'Shipments' },
          { href: '/admin/finance/expenses', label: 'Expenses' },
        ]}
      />
      <ConsoleSection
        loading={shipments.loading}
        error={shipments.error}
        onRetry={shipments.reload}
        empty={rows.length === 0}
        emptyTitle="No inbound shipments"
        emptyBody="Ship a purchase order first, then enter its freight, duty, and clearance here."
      >
        <DataTable
          headers={['Supplier', 'Received', 'Freight', 'Duty', 'Clearance', 'Status', 'Action']}
          cards={rows.map((row) => (
            <JobCard
              key={row.id}
              title={row.supplier}
              meta={`${row.monthBucket} · ${row.receivedUnits} received`}
              actions={
                <RowActions>
                  <IconButton label="Enter shipment costs" icon="edit" onClick={() => openEdit(row)} />
                </RowActions>
              }
            >
              <p className="text-sm">{row.allocatedAt ? 'Allocated' : row.costsSavedAt ? 'Waiting for received units' : 'Costs not entered'}</p>
            </JobCard>
          ))}
        >
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-ink/5">
              <Td>
                {row.supplier}
                <span className="mt-0.5 block text-xs text-ink/45">{row.monthBucket}</span>
              </Td>
              <Td muted>{row.receivedUnits}</Td>
              <Td muted>{row.freightCents == null ? '—' : formatEur(row.freightCents)}</Td>
              <Td muted>{row.dutyCents == null ? '—' : formatEur(row.dutyCents)}</Td>
              <Td muted>{row.clearanceCents == null ? '—' : formatEur(row.clearanceCents)}</Td>
              <Td muted>{row.allocatedAt ? 'Allocated' : row.costsSavedAt ? 'Waiting for received units' : 'Costs not entered'}</Td>
              <Td nowrap>
                <RowActions>
                  <IconButton label="Enter shipment costs" icon="edit" onClick={() => openEdit(row)} />
                </RowActions>
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {draft ? (
        <Modal title={`Costs for ${draft.supplier}`} onClose={() => setDraft(null)}>
          {formError ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {formError}
            </p>
          ) : null}
          <form key={draft.id} onSubmit={(e) => void saveCosts(e)} className="space-y-3">
            <Field label="Freight (EUR)">
              <input name="freight" required inputMode="decimal" min={0} step="0.01" defaultValue={euroInput(draft.freightCents)} className={fieldClass} />
            </Field>
            <Field label="Customs duty (EUR)">
              <input name="duty" required inputMode="decimal" min={0} step="0.01" defaultValue={euroInput(draft.dutyCents)} className={fieldClass} />
            </Field>
            <Field label="Customs handling (EUR)">
              <input name="clearance" required inputMode="decimal" min={0} step="0.01" defaultValue={euroInput(draft.clearanceCents)} className={fieldClass} />
            </Field>
            <Field label="Import VAT (EUR)">
              <input name="importVat" required inputMode="decimal" min={0} step="0.01" defaultValue={euroInput(draft.importVatCents)} className={fieldClass} />
            </Field>
            <Field label="Import VAT treatment">
              <Select
                value={vatTreatment}
                onChange={(value) => setVatTreatment(value as Shipment['importVatTreatment'])}
                options={[
                  { value: 'IN_COST', label: 'VAT stays in the cost' },
                  { value: 'RECLAIMABLE', label: 'VAT can be reclaimed' },
                  { value: 'REVIEW', label: 'Needs a VAT decision' },
                ]}
              />
            </Field>
            <Field label="Spread by">
              <Select
                value={basis}
                onChange={(value) => setBasis(value as 'QUANTITY' | 'VALUE')}
                options={[
                  { value: 'QUANTITY', label: 'Quantity received' },
                  { value: 'VALUE', label: 'Supplier value received' },
                ]}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="submit">Save and allocate</PrimaryButton>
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
