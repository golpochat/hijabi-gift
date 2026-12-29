'use client';

import { FormEvent, useMemo, useState } from 'react';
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
  Select,
  Td,
  fieldClass,
} from '@/components/dashboard-ui';
import { formatEur } from '@hijabigift/utils';

type Category = {
  id: string;
  name: string;
  layer: 'FULFILMENT' | 'OPERATING' | 'CAPITAL';
};

type Expense = {
  id: string;
  incurredOn: string;
  payee: string;
  amountCents: number;
  vatCents: number;
  vatTreatment: 'IN_COST' | 'RECLAIMABLE' | 'REVIEW';
  spreadMonths: number | null;
  note: string | null;
  category: Category;
};

const LAYER_LABEL = {
  FULFILMENT: 'Order cost',
  OPERATING: 'Running cost',
  CAPITAL: 'Equipment',
};

const VAT_LABEL = {
  IN_COST: 'VAT stays in the cost',
  RECLAIMABLE: 'VAT can be reclaimed',
  REVIEW: 'Needs a VAT decision',
};

function dublinDay(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' });
}

function dayLabel(value: string) {
  return value.slice(0, 10);
}

function centsFromEuro(raw: string) {
  const value = Number(raw);
  if (!Number.isFinite(value)) return NaN;
  return Math.round(value * 100);
}

export default function AdminExpenses() {
  const today = dublinDay();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const query = params.toString();
  const expenses = useConsoleQuery<Expense[]>(`/admin/finance/expenses${query ? `?${query}` : ''}`, 'Could not load expenses');
  const categories = useConsoleQuery<Category[]>('/admin/finance/categories', 'Could not load expense categories');
  const [draft, setDraft] = useState<Expense | 'new' | null>(null);
  const [formError, setFormError] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [vatTreatment, setVatTreatment] = useState<Expense['vatTreatment']>('IN_COST');
  const rows = expenses.data ?? [];
  const cats = categories.data ?? [];
  const editing = draft && draft !== 'new' ? draft : null;
  const selected = cats.find((row) => row.id === categoryId);

  const grouped = useMemo(
    () =>
      cats.map((row) => ({
        value: row.id,
        label: `${row.name} · ${LAYER_LABEL[row.layer]}`,
      })),
    [cats],
  );

  function openCreate() {
    setFormError('');
    setCategoryId(cats[0]?.id ?? '');
    setVatTreatment('IN_COST');
    setDraft('new');
  }

  function openEdit(row: Expense) {
    setFormError('');
    setCategoryId(row.category.id);
    setVatTreatment(row.vatTreatment);
    setDraft(row);
  }

  async function saveExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError('');
    const form = new FormData(e.currentTarget);
    const amountCents = centsFromEuro(String(form.get('amount') ?? ''));
    const vatRaw = String(form.get('vat') ?? '').trim();
    const spreadRaw = String(form.get('spreadMonths') ?? '').trim();
    const body = {
      incurredOn: String(form.get('incurredOn') ?? ''),
      categoryId,
      payee: String(form.get('payee') ?? ''),
      amountCents,
      vatCents: vatRaw ? centsFromEuro(vatRaw) : 0,
      vatTreatment,
      spreadMonths: selected?.layer === 'CAPITAL' && spreadRaw ? Number(spreadRaw) : null,
      note: String(form.get('note') ?? '').trim() || null,
    };
    const res = await fetch(editing ? `${API}/admin/finance/expenses/${editing.id}` : `${API}/admin/finance/expenses`, {
      method: editing ? 'PATCH' : 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, editing ? 'Could not update this expense.' : 'Could not save this expense.'));
      return;
    }
    setDraft(null);
    expenses.reload();
  }

  async function voidExpense(row: Expense) {
    setFormError('');
    const res = await fetch(`${API}/admin/finance/expenses/${row.id}`, { method: 'DELETE', credentials: 'include' });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      setFormError(apiErrorMessage(payload, 'Could not remove this expense.'));
      return;
    }
    expenses.reload();
  }

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Record running costs, order costs, and equipment. Supplier purchase price stays on the product until shipment costs are allocated."
        actions={
          <PrimaryButton type="button" onClick={openCreate} disabled={!cats.length}>
            Add expense
          </PrimaryButton>
        }
      />
      <Tabs
        current="/admin/finance/expenses"
        items={[
          { href: '/admin/finance', label: 'Profit' },
          { href: '/admin/finance/costs', label: 'Costs' },
          { href: '/admin/finance/shipments', label: 'Shipments' },
          { href: '/admin/finance/expenses', label: 'Expenses' },
        ]}
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label="From">
          <input type="date" className={fieldClass} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <input type="date" className={fieldClass} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {formError && !draft ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {formError}
        </p>
      ) : null}
      <ConsoleSection
        loading={expenses.loading || categories.loading}
        error={expenses.error || categories.error}
        onRetry={() => {
          expenses.reload();
          categories.reload();
        }}
        empty={rows.length === 0}
        emptyTitle="No expenses in this period"
        emptyBody="Add VPS, domain, postage, wages, or equipment. Amounts are in euro."
      >
        <DataTable
          headers={['Date', 'Payee', 'Category', 'Amount', 'VAT', 'Action']}
          cards={rows.map((row) => (
            <JobCard
              key={row.id}
              title={row.payee}
              meta={`${dayLabel(row.incurredOn)} · ${row.category.name}`}
              actions={
                <RowActions>
                  <IconButton label="Edit expense" icon="edit" onClick={() => openEdit(row)} />
                  <IconButton label="Remove expense" icon="trash" onClick={() => void voidExpense(row)} />
                </RowActions>
              }
            >
              <p className="text-sm">{formatEur(row.amountCents)}</p>
            </JobCard>
          ))}
        >
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-ink/5">
              <Td muted>{dayLabel(row.incurredOn)}</Td>
              <Td>
                {row.payee}
                {row.note ? <span className="mt-0.5 block text-xs text-ink/45">{row.note}</span> : null}
              </Td>
              <Td muted>
                {row.category.name}
                <span className="mt-0.5 block text-xs">{LAYER_LABEL[row.category.layer]}</span>
              </Td>
              <Td>{formatEur(row.amountCents)}</Td>
              <Td muted>{VAT_LABEL[row.vatTreatment]}</Td>
              <Td nowrap>
                <RowActions>
                  <IconButton label="Edit expense" icon="edit" onClick={() => openEdit(row)} />
                  <IconButton label="Remove expense" icon="trash" onClick={() => void voidExpense(row)} />
                </RowActions>
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {draft ? (
        <Modal title={editing ? 'Edit expense' : 'Add expense'} onClose={() => setDraft(null)}>
          {formError ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {formError}
            </p>
          ) : null}
          <form key={editing?.id ?? 'new'} onSubmit={(e) => void saveExpense(e)} className="space-y-3">
            <Field label="Date">
              <input name="incurredOn" type="date" required defaultValue={editing ? dayLabel(editing.incurredOn) : today} className={fieldClass} />
            </Field>
            <Field label="Payee">
              <input name="payee" required maxLength={120} defaultValue={editing?.payee ?? ''} className={fieldClass} />
            </Field>
            <Field label="Category">
              <Select name="categoryId" value={categoryId} onChange={setCategoryId} options={grouped} required />
            </Field>
            <Field label="Amount (EUR)">
              <input
                name="amount"
                required
                inputMode="decimal"
                min={0.01}
                step="0.01"
                defaultValue={editing ? (editing.amountCents / 100).toFixed(2) : ''}
                className={fieldClass}
              />
            </Field>
            <Field label="VAT in that amount (EUR)" hint="Leave blank if you are not separating VAT.">
              <input
                name="vat"
                inputMode="decimal"
                min={0}
                step="0.01"
                defaultValue={editing && editing.vatCents ? (editing.vatCents / 100).toFixed(2) : ''}
                className={fieldClass}
              />
            </Field>
            <Field label="VAT treatment">
              <Select
                name="vatTreatment"
                value={vatTreatment}
                onChange={(value) => setVatTreatment(value as Expense['vatTreatment'])}
                options={[
                  { value: 'IN_COST', label: VAT_LABEL.IN_COST },
                  { value: 'RECLAIMABLE', label: VAT_LABEL.RECLAIMABLE },
                  { value: 'REVIEW', label: VAT_LABEL.REVIEW },
                ]}
              />
            </Field>
            {selected?.layer === 'CAPITAL' ? (
              <Field label="Spread over months" hint="Leave blank to record the purchase without charging this month’s profit.">
                <input
                  name="spreadMonths"
                  inputMode="numeric"
                  min={1}
                  max={120}
                  defaultValue={editing?.spreadMonths ?? ''}
                  className={fieldClass}
                />
              </Field>
            ) : null}
            <Field label="Receipt note">
              <input name="note" maxLength={500} defaultValue={editing?.note ?? ''} className={fieldClass} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="submit">{editing ? 'Save' : 'Add expense'}</PrimaryButton>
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
