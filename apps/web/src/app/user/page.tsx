'use client';

import Link from 'next/link';
import { useConsoleQuery } from '@/lib/console-query';
import { PageHeader } from '@/components/page-header';
import { AccountOrdersTable, type AccountOrderRow } from '@/components/account-orders-table';
import { useSession } from '@/components/session-provider';

export default function UserHome() {
  const { me } = useSession();
  const { data, error, loading, reload } = useConsoleQuery<AccountOrderRow[]>(
    '/account/orders',
    'Could not load your orders',
  );
  const orders = data ?? [];

  if (!me) return null;

  return (
    <div>
      <PageHeader
        title={`Hello, ${me.name}`}
        description="Orders, wishlist, profile, and addresses live here. Keep shopping from the bag."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-xs uppercase tracking-widest text-ink/70">Orders</p>
          <p className="mt-2 font-serif text-3xl">{loading ? '—' : String(orders.length)}</p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-xs uppercase tracking-widest text-ink/70">Email</p>
          <p className="mt-2 truncate font-serif text-2xl">{me.email}</p>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-white p-5">
          <p className="text-xs uppercase tracking-widest text-ink/70">Phone</p>
          <p className="mt-2 font-serif text-2xl">{me.phone?.trim() ? me.phone : '—'}</p>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/shop" className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 py-2.5 text-sm text-cream no-underline">
          Shop the edit
        </Link>
        <Link href="/user/wishlist" className="inline-flex min-h-11 items-center rounded-full border border-ink/15 px-5 py-2.5 text-sm no-underline hover:border-accent">
          Wishlist
        </Link>
      </div>
      <h2 className="mt-10 font-serif text-2xl">Recent orders</h2>
      <div className="mt-3">
        {loading ? (
          <div aria-busy="true" aria-label="Loading orders" className="space-y-3">
            <div className="skeleton h-20" />
            <div className="skeleton h-20" />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
            <p className="text-sm text-red-800" role="alert">
              {error}
            </p>
            <button type="button" className="mt-3 min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm text-cream" onClick={() => void reload()}>
              Retry
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink/15 px-6 py-12 text-center">
            <p className="font-serif text-xl">No orders yet</p>
            <p className="mt-2 text-sm text-ink/70">When you check out, they will appear here.</p>
          </div>
        ) : (
          <AccountOrdersTable orders={orders} compact />
        )}
      </div>
    </div>
  );
}
