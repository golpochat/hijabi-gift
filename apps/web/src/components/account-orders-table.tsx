'use client';

import Link from 'next/link';
import { CHANNEL_LABEL, ORDER_STATUS_LABEL, type SalesChannel } from '@hijabigift/config';
import { formatEur } from '@hijabigift/utils';
import { orderItemsLabel, orderRef, orderWhen } from '@/lib/order-display';

export type AccountOrderRow = {
  id: string;
  status: string;
  channel: SalesChannel;
  fulfillment: string;
  totalCents: number;
  createdAt: string;
  items: { title: string; quantity: number }[];
};

export function AccountOrdersTable({
  orders,
  compact,
}: {
  orders: AccountOrderRow[];
  compact?: boolean;
}) {
  const rows = compact ? orders.slice(0, 5) : orders;

  return (
    <>
      <ul className="space-y-3">
        {rows.map((order) => (
          <li key={order.id}>
            <Link
              href={`/user/orders/${order.id}`}
              className="block rounded-2xl border border-ink/10 bg-white p-5 no-underline transition-colors hover:border-accent"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{orderRef(order.id)}</p>
                  <p className="mt-1 text-sm text-ink/70">{orderWhen(order.createdAt)}</p>
                </div>
                <p className="font-medium tabular-nums">{formatEur(order.totalCents)}</p>
              </div>
              <p className="mt-3 text-sm">{orderItemsLabel(order.items)}</p>
              <p className="mt-2 text-xs text-ink/70">
                {CHANNEL_LABEL[order.channel] ?? order.channel} ·{' '}
                {order.fulfillment === 'COLLECTION' ? 'Collection' : 'Delivery'} ·{' '}
                {ORDER_STATUS_LABEL[order.status] ?? order.status}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {compact && orders.length > 5 ? (
        <p className="mt-3 text-sm">
          <Link href="/user/orders" className="no-underline hover:text-accent">
            View all orders
          </Link>
        </p>
      ) : null}
    </>
  );
}
