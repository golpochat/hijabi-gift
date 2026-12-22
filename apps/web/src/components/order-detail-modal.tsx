'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API, apiErrorMessage } from '@/lib/api';
import { DataTable, JobCard, Modal, PrimaryButton, SecondaryButton, Td } from '@/components/dashboard-ui';
import { CHANNEL_LABEL, ORDER_STATUS_LABEL, countyLabel, isVatRegistered, type SalesChannel } from '@hijabigift/config';
import { formatEur } from '@hijabigift/utils';
import { orderRef } from '@/lib/order-display';

export type OrderDetail = {
  id: string;
  ticket?: string | null;
  channel?: SalesChannel | string | null;
  status: string;
  createdAt: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  fulfillment: string;
  paymentMethod: string;
  shippingCounty?: string | null;
  cashierName?: string | null;
  giftNote?: string | null;
  promoCode?: string | null;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents?: number;
  address?: {
    line1: string;
    line2?: string | null;
    city: string;
    county?: string | null;
    eircode?: string | null;
  } | null;
  shipments?: { carrier?: string | null; trackingNo?: string | null }[];
  items: {
    title: string;
    sku: string;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
};

export function canPrintOrder(status: string) {
  return status !== 'PENDING_PAYMENT' && status !== 'CANCELLED';
}

function channelLabel(channel?: string | null) {
  if (!channel) return 'Order';
  return CHANNEL_LABEL[channel as SalesChannel] ?? channel;
}

function addressLines(order: OrderDetail) {
  const address = order.address;
  if (address) {
    const county = countyLabel(address.county) ?? address.county;
    return [address.line1, address.line2, address.city, county && county !== address.city ? county : null, address.eircode]
      .filter(Boolean)
      .join(', ');
  }
  const county = countyLabel(order.shippingCounty);
  return county ? `Ireland delivery · ${county}` : null;
}

export function OrderDetailModal({
  loadPath,
  printPath,
  packHref,
  onClose,
}: {
  loadPath: string;
  printPath?: string;
  packHref?: string;
  onClose: () => void;
}) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setOrder(null);
    setError('');
    setNote('');
    fetch(`${API}${loadPath}`, { credentials: 'include' })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as (OrderDetail & { message?: string }) | null;
        if (cancelled) return;
        if (!res.ok || !payload?.id) {
          setError(apiErrorMessage(payload, 'Could not load this order'));
          return;
        }
        setOrder(payload);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load this order');
      });
    return () => {
      cancelled = true;
    };
  }, [loadPath]);

  async function printReceipt() {
    if (!printPath) return;
    setError('');
    setNote('');
    setBusy(true);
    const res = await fetch(`${API}${printPath}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    const payload = (await res.json().catch(() => ({}))) as {
      message?: string;
      printed?: boolean;
      error?: string;
      duplicate?: boolean;
    };
    setBusy(false);
    if (!res.ok) {
      setError(apiErrorMessage(payload, 'Could not print this receipt'));
      return;
    }
    setNote(
      payload.printed
        ? payload.duplicate
          ? 'Duplicate copy sent to the till printer.'
          : 'Receipt sent to the till printer.'
        : payload.error || 'Printer did not accept the receipt.',
    );
  }

  const title = order ? `Order ${order.ticket ?? orderRef(order.id)}` : 'Order';
  const shipment = order?.shipments?.find((row) => row.trackingNo || row.carrier);

  return (
    <Modal title={title} onClose={onClose} wide>
      {error ? (
        <p className="mb-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {note ? <p className="mb-3 text-sm text-ink/70">{note}</p> : null}
      {!order && !error ? <p className="text-sm text-ink/55">Loading this order…</p> : null}
      {order ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wider text-ink/45">Customer</p>
              <p className="mt-1">{order.name}</p>
              <p className="text-sm text-ink/55">{order.email || 'Walk-in'}</p>
              {order.phone ? <p className="text-sm text-ink/55">{order.phone}</p> : null}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-ink/45">Sale</p>
              <p className="mt-1">
                {channelLabel(order.channel)} · {ORDER_STATUS_LABEL[order.status] ?? order.status}
              </p>
              <p className="text-sm text-ink/55">
                {order.fulfillment === 'COLLECTION' ? 'Collect in Dublin' : 'Ireland delivery'}
                {order.paymentMethod === 'CASH' ? ' · Cash' : ' · Card'}
              </p>
              <p className="text-sm text-ink/55">
                {new Date(order.createdAt).toLocaleString('en-IE', { hour12: false })}
                {order.cashierName ? ` · ${order.cashierName}` : ''}
              </p>
            </div>
          </div>
          {addressLines(order) ? (
            <p className="text-sm text-ink/70">{addressLines(order)}</p>
          ) : null}
          {order.giftNote ? <p className="text-sm text-ink/70">Gift note: {order.giftNote}</p> : null}
          {order.promoCode ? <p className="text-sm text-ink/70">Coupon {order.promoCode}</p> : null}
          {shipment ? (
            <p className="text-sm text-ink/70">
              {shipment.carrier ?? 'Carrier'}
              {shipment.trackingNo ? ` · ${shipment.trackingNo}` : ''}
            </p>
          ) : null}
          <DataTable
            headers={['Item', 'SKU', 'Qty', 'Each', 'Line']}
            cards={order.items.map((item, index) => (
              <JobCard
                key={`${item.sku}-${index}`}
                title={item.title}
                meta={`${item.size} / ${item.color} · ${item.sku}`}
              >
                <p className="mt-2 text-sm">
                  {item.quantity} × {formatEur(item.unitPriceCents)} · {formatEur(item.unitPriceCents * item.quantity)}
                </p>
              </JobCard>
            ))}
          >
            {order.items.map((item, index) => (
              <tr key={`${item.sku}-${index}`}>
                <Td>
                  <span className="block">{item.title}</span>
                  <span className="block text-xs text-ink/45">
                    {item.size} / {item.color}
                  </span>
                </Td>
                <Td muted>
                  <span className="font-mono text-xs">{item.sku}</span>
                </Td>
                <Td>{item.quantity}</Td>
                <Td muted>{formatEur(item.unitPriceCents)}</Td>
                <Td>{formatEur(item.unitPriceCents * item.quantity)}</Td>
              </tr>
            ))}
          </DataTable>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-ink/55">Subtotal</dt>
              <dd>{formatEur(order.subtotalCents)}</dd>
            </div>
            {order.discountCents > 0 ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink/55">Discount</dt>
                <dd>-{formatEur(order.discountCents)}</dd>
              </div>
            ) : null}
            {order.fulfillment === 'DELIVERY' ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink/55">Delivery</dt>
                <dd>{order.shippingCents === 0 ? 'Free' : formatEur(order.shippingCents)}</dd>
              </div>
            ) : null}
            {isVatRegistered() ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink/55">VAT</dt>
                <dd>{formatEur(order.taxCents)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 font-medium">
              <dt>Total</dt>
              <dd>{formatEur(order.totalCents)}</dd>
            </div>
            {order.refundedCents ? (
              <div className="flex justify-between gap-4">
                <dt className="text-ink/55">Refunded</dt>
                <dd>{formatEur(order.refundedCents)}</dd>
              </div>
            ) : null}
          </dl>
          <div className="flex flex-wrap gap-2">
            {printPath && canPrintOrder(order.status) ? (
              <PrimaryButton type="button" disabled={busy} onClick={() => void printReceipt()}>
                {busy ? 'Printing…' : 'Print receipt'}
              </PrimaryButton>
            ) : null}
            {packHref ? (
              <Link href={packHref} className="inline-flex min-h-11 items-center rounded-lg border border-ink/15 px-3 py-2.5 text-sm no-underline hover:border-ink/40">
                Open pack list
              </Link>
            ) : null}
            <SecondaryButton type="button" onClick={onClose}>
              Close
            </SecondaryButton>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
