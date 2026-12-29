'use client';

import { useState } from 'react';
import { API } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader, StatCard } from '@/components/page-header';
import { Field, SecondaryButton, Tabs, fieldClass } from '@/components/dashboard-ui';
import { formatEur } from '@hijabigift/utils';

type Profit = {
  goodsSalesCents: number;
  refundCents: number;
  refundGoodsCents: number;
  refundDeliveryCents: number;
  netSalesCents: number;
  deliveryIncomeCents: number;
  cogsCents: number;
  grossProfitCents: number;
  fulfilmentCents: number;
  contributionCents: number;
  operatingCents: number;
  capitalChargeCents: number;
  capitalPurchaseCents: number;
  netProfitCents: number;
  orderCount: number;
  missingCostUnits: number;
  estimatedCostUnits: number;
  reviewExpenseCount: number;
  missingSkus: string[];
  complete: boolean;
  vatRegistered: boolean;
};

function dublinDay(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' });
}

const LINES: { key: keyof Profit; label: string; hint?: string }[] = [
  { key: 'goodsSalesCents', label: 'Goods after discount' },
  { key: 'refundGoodsCents', label: 'Refunds against goods' },
  { key: 'netSalesCents', label: 'Net sales', hint: 'Goods after discount, less goods refunds. A refund is counted in the month it was issued.' },
  { key: 'cogsCents', label: 'Cost of goods sold' },
  { key: 'grossProfitCents', label: 'Gross profit' },
  { key: 'deliveryIncomeCents', label: 'Delivery kept after refunds', hint: 'Customer delivery charges, less any refunded delivery' },
  { key: 'fulfilmentCents', label: 'Postage, packing, card fees, returns' },
  { key: 'contributionCents', label: 'Contribution' },
  { key: 'operatingCents', label: 'Running costs' },
  { key: 'capitalChargeCents', label: 'Equipment spread this period' },
  { key: 'netProfitCents', label: 'Net profit' },
];

export default function AdminFinance() {
  const today = dublinDay();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const query = params.toString();
  const { data, error, loading, reload } = useConsoleQuery<Profit>(
    `/admin/finance/profit${query ? `?${query}` : ''}`,
    'Could not load the profit report',
  );
  const readiness = useConsoleQuery<{ incompleteSkus: number; liveSkus: number; checkoutBlocked: boolean }>(
    '/admin/finance/readiness',
    'Could not load cost readiness',
  );

  async function exportCsv() {
    const res = await fetch(`${API}/admin/finance/profit/export${query ? `?${query}` : ''}`, { credentials: 'include' });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'profit.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeader
        title="Finance"
        description="Gross profit is what remains after the goods. Net profit is what remains after the shop’s running costs. Checkout prices are unchanged."
        actions={
          <SecondaryButton type="button" onClick={() => void exportCsv()}>
            Export CSV
          </SecondaryButton>
        }
      />
      <Tabs
        current="/admin/finance"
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
      <ConsoleSection loading={loading} error={data ? '' : error} onRetry={reload}>
        {data ? (
          <>
            {!data.complete ? (
              <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950" role="status">
                This report is incomplete.
                {data.missingCostUnits
                  ? ` ${data.missingCostUnits} sold unit${data.missingCostUnits === 1 ? '' : 's'} ${data.missingCostUnits === 1 ? 'has' : 'have'} no cost, so ${data.missingCostUnits === 1 ? 'it is' : 'they are'} left out of cost of goods rather than counted as zero.`
                  : ''}
                {data.reviewExpenseCount
                  ? ` ${data.reviewExpenseCount} expense${data.reviewExpenseCount === 1 ? '' : 's'} still need a VAT decision.`
                  : ''}
                {data.missingSkus.length ? ` SKUs: ${data.missingSkus.join(', ')}.` : ''}
              </p>
            ) : null}
            {data.estimatedCostUnits ? (
              <p className="mb-4 text-sm text-ink/70">
                {data.estimatedCostUnits} earlier {data.estimatedCostUnits === 1 ? 'sale' : 'sales'} used the current product cost, because those orders were placed before cost was saved on the sale.
              </p>
            ) : null}
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              <StatCard label="Gross profit" value={formatEur(data.grossProfitCents)} hint={data.complete ? `${data.orderCount} paid ${data.orderCount === 1 ? 'order' : 'orders'}` : 'Incomplete'} />
              <StatCard label="Contribution" value={formatEur(data.contributionCents)} hint="After delivery income and order costs" />
              <StatCard label="Net profit" value={formatEur(data.netProfitCents)} hint={data.complete ? 'After running costs' : 'Incomplete'} />
            </div>
            <section className="rounded-2xl border border-ink/10 bg-white">
              <h2 className="border-b border-ink/10 px-5 py-3 text-sm font-medium">Profit and loss</h2>
              <dl className="divide-y divide-ink/10">
                {LINES.map((line) => (
                  <div key={line.key} className="flex items-baseline justify-between gap-4 px-5 py-3 text-sm">
                    <dt>
                      {line.label}
                      {line.hint ? <span className="mt-0.5 block text-xs text-ink/45">{line.hint}</span> : null}
                    </dt>
                    <dd className="tabular-nums">{formatEur(data[line.key] as number)}</dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-4 px-5 py-3 text-sm text-ink/70">
                  <dt>Equipment bought this period</dt>
                  <dd className="tabular-nums">{formatEur(data.capitalPurchaseCents)}</dd>
                </div>
              </dl>
            </section>
            {readiness.data ? (
              <p className="mt-4 text-sm text-ink/70">
                Checkout still takes payment.
                {readiness.data.incompleteSkus
                  ? ` ${readiness.data.incompleteSkus} of ${readiness.data.liveSkus} live SKUs do not yet have a reviewed landed cost, so a price floor is not enforced.`
                  : ' Every live SKU has a reviewed landed cost. Checkout still does not block a sale.'}
              </p>
            ) : null}
            <p className="mt-4 text-xs leading-relaxed text-ink/50">
              {data.vatRegistered
                ? 'Sales VAT is not treated as income on this report. Reclaimable purchase VAT is left out of cost.'
                : 'The shop is not VAT-registered, so purchase VAT stays inside the cost you enter.'}{' '}
              A discount reduces sales. It is not an expense. Customer delivery is income, shown apart from goods. Equipment is listed when bought, and only a monthly spread reduces net profit.
            </p>
          </>
        ) : null}
      </ConsoleSection>
    </div>
  );
}
