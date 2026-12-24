'use client';

import { useMemo, useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { Field, PrimaryButton, SecondaryButton, fieldClass } from '@/components/dashboard-ui';
import { ReturnsQueue } from '@/components/returns-queue';
import { formatEur } from '@hijabigift/utils';
import { CHANNEL_LABEL, ORDER_STATUS_LABEL, type SalesChannel } from '@hijabigift/config';

type LookupOrder = {
  id: string;
  ticket: string;
  channel: string;
  status: string;
  fulfillment: string;
  paymentMethod: string;
  name: string;
  email: string;
  totalCents: number;
  refundedCents: number;
  eligible: boolean;
  canMarkCollected: boolean;
  openReturnId: string | null;
  items: { id: string; title: string; sku: string; size: string; color: string; quantity: number; unitPriceCents: number }[];
};

export default function StaffReturns() {
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState<LookupOrder | null>(null);
  const [reason, setReason] = useState('Walk-in return');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<'lookup' | 'collect' | 'start' | ''>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [queueKey, setQueueKey] = useState(0);

  const selected = useMemo(
    () =>
      (order?.items ?? [])
        .map((item) => ({ orderItemId: item.id, quantity: qty[item.id] ?? item.quantity }))
        .filter((line) => line.quantity > 0),
    [order, qty],
  );

  async function lookup() {
    setError('');
    setNotice('');
    setBusy('lookup');
    const res = await fetch(`${API}/staff/returns/lookup?q=${encodeURIComponent(query.trim())}`, { credentials: 'include' });
    const payload = await res.json().catch(() => null);
    setBusy('');
    if (!res.ok) {
      setOrder(null);
      setError(apiErrorMessage(payload, 'No sale matched that ticket or order reference.'));
      return;
    }
    const next = payload as LookupOrder;
    setOrder(next);
    setQty(Object.fromEntries(next.items.map((item) => [item.id, item.quantity])));
  }

  async function markCollected() {
    if (!order) return;
    setError('');
    setNotice('');
    setBusy('collect');
    const res = await fetch(`${API}/staff/orders/${order.id}/collect`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const payload = await res.json().catch(() => null);
    setBusy('');
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not mark this till sale collected.'));
      return;
    }
    const next = payload as LookupOrder;
    setOrder(next);
    setNotice('Till sale marked collected. You can take the return now.');
  }

  async function startReturn() {
    if (!order) return;
    setError('');
    setNotice('');
    setBusy('start');
    const res = await fetch(`${API}/staff/returns`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order.id, reason: reason.trim(), items: selected }),
    });
    const payload = await res.json().catch(() => null);
    setBusy('');
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not start this return.'));
      return;
    }
    setNotice('Return opened. Approve it, then receive and refund.');
    setQueueKey((value) => value + 1);
    await lookup();
  }

  return (
    <div>
      <PageHeader
        title="Returns"
        description="Look up a ticket, take a walk-in return on an opening day, restock, and refund. An exchange is a return plus a new till sale."
      />
      {error ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mb-4 text-sm text-ink/70" role="status">
          {notice}
        </p>
      ) : null}
      <section className="mb-8 rounded-2xl border border-ink/10 bg-white p-5">
        <h2 className="font-sans text-xl">Find a sale</h2>
        <p className="mt-1 text-sm text-ink/70">Use the till ticket or the first eight characters of the order reference.</p>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void lookup();
          }}
        >
          <div className="min-w-56 flex-1">
            <Field label="Ticket or order reference">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={fieldClass}
                placeholder="D02CD4F9"
                autoComplete="off"
              />
            </Field>
          </div>
          <PrimaryButton type="submit" disabled={busy !== '' || query.trim().length < 4}>
            {busy === 'lookup' ? 'Looking up…' : 'Look up'}
          </PrimaryButton>
        </form>
        {order ? (
          <div className="mt-5 space-y-4 border-t border-ink/10 pt-5">
            <div>
              <p className="font-mono text-sm">{order.ticket}</p>
              <p className="mt-1 text-sm text-ink/70">
                {order.name} · {order.email} · {formatEur(order.totalCents)}
              </p>
              <p className="mt-1 text-xs text-ink/55">
                {CHANNEL_LABEL[order.channel as SalesChannel] ?? order.channel} ·{' '}
                {order.fulfillment === 'COLLECTION' ? 'Collection' : 'Delivery'} ·{' '}
                {ORDER_STATUS_LABEL[order.status] ?? order.status} · {order.paymentMethod === 'CASH' ? 'Cash' : 'Card'}
              </p>
            </div>
            {order.canMarkCollected ? (
              <SecondaryButton type="button" disabled={busy !== ''} onClick={() => void markCollected()}>
                {busy === 'collect' ? 'Marking collected…' : 'Mark collected'}
              </SecondaryButton>
            ) : null}
            {!order.eligible ? (
              <p className="text-sm text-ink/70">
                {order.status === 'REFUNDED'
                  ? 'This sale is already refunded.'
                  : order.canMarkCollected
                    ? 'This till sale was handed over at the counter. Mark it collected before taking the return.'
                    : 'Returns open after the order is delivered or collected.'}
              </p>
            ) : null}
            {order.openReturnId ? <p className="text-sm text-ink/70">A return is already open on this sale. Use the queue below.</p> : null}
            {order.eligible && !order.openReturnId ? (
              <div className="space-y-3">
                <Field label="Reason">
                  <input value={reason} onChange={(event) => setReason(event.target.value)} className={fieldClass} />
                </Field>
                <ul className="space-y-2">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/10 px-3 py-2">
                      <span className="text-sm">
                        {item.title} · {item.size} / {item.color}
                        <span className="mt-0.5 block font-mono text-xs text-ink/45">{item.sku}</span>
                      </span>
                      <label className="flex items-center gap-2 text-sm">
                        Qty
                        <input
                          type="number"
                          min={0}
                          max={item.quantity}
                          value={qty[item.id] ?? item.quantity}
                          onChange={(event) =>
                            setQty((current) => ({
                              ...current,
                              [item.id]: Math.max(0, Math.min(item.quantity, Number(event.target.value) || 0)),
                            }))
                          }
                          className={`${fieldClass} w-20`}
                        />
                      </label>
                    </li>
                  ))}
                </ul>
                <PrimaryButton type="button" disabled={busy !== '' || selected.length === 0 || reason.trim().length < 5} onClick={() => void startReturn()}>
                  {busy === 'start' ? 'Opening return…' : 'Start return'}
                </PrimaryButton>
              </div>
            ) : null}
          </div>
        ) : null}
      </section>
      <ReturnsQueue
        key={queueKey}
        packHref={(orderId) => `/staff/pack/${orderId}`}
        onChanged={() => {
          if (query.trim().length >= 4) void lookup();
        }}
      />
    </div>
  );
}
