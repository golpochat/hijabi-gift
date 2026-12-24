'use client';

import { useConsoleQuery } from '@/lib/console-query';
import { PageHeader } from '@/components/page-header';
import { AccountOrdersTable, type AccountOrderRow } from '@/components/account-orders-table';

export default function UserOrders() {
  const { data, error, loading, reload } = useConsoleQuery<AccountOrderRow[]>(
    '/account/orders',
    'Could not load your orders',
  );
  const orders = data ?? [];

  return (
    <div>
      <PageHeader title="Orders" description="Purchases on this account, including web, WhatsApp, and in-person." />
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
        <AccountOrdersTable orders={orders} />
      )}
    </div>
  );
}
