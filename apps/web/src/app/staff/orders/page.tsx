'use client';

import { useState } from 'react';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { DataTable, IconButton, JobCard, Td } from '@/components/dashboard-ui';
import { StaffOrderActions } from '@/components/staff-order-actions';
import { OrderDetailModal } from '@/components/order-detail-modal';
import { ORDER_STATUS_LABEL } from '@hijabigift/config';
import { formatEur } from '@hijabigift/utils';
import { seesAllStaffSales } from '@/lib/rbac';
import { useSession } from '@/components/session-provider';

export type StaffSale = {
  id: string;
  ticket: string;
  createdAt: string;
  name: string;
  email: string | null;
  status: string;
  fulfillment: string;
  paymentMethod: string;
  totalCents: number;
  refundedCents?: number;
  cashierName?: string | null;
  storeWide?: boolean;
  items: { title: string; quantity: number }[];
};

export default function StaffOrders() {
  const { me } = useSession();
  const storeWide = seesAllStaffSales(me);
  const { data, error, loading, reload } = useConsoleQuery<StaffSale[]>(
    '/staff/orders',
    'Could not load till orders',
  );
  const rows = data ?? [];
  const [openId, setOpenId] = useState('');

  return (
    <div>
      <PageHeader
        title="Orders"
        description={
          storeWide
            ? 'Every till sale, from every cashier. Open a ticket to see the lines, reprint, or email the receipt.'
            : 'Till sales you placed. Open a ticket to see the lines, reprint, or email the receipt.'
        }
      />
      <ConsoleSection
        loading={loading}
        error={error}
        onRetry={reload}
        empty={rows.length === 0}
        emptyTitle="No till sales yet"
        emptyBody={storeWide ? 'POS sales from any staff member will appear here.' : 'Sales you take on POS will appear here.'}
      >
        <DataTable
          headers={
            storeWide
              ? ['Ticket', 'When', 'Staff', 'Customer', 'Pay', 'Total', 'Status', 'Action']
              : ['Ticket', 'When', 'Customer', 'Pay', 'Total', 'Status', 'Action']
          }
          cards={rows.map((order) => (
            <JobCard
              key={order.id}
              title={order.ticket}
              meta={`${new Date(order.createdAt).toLocaleString('en-IE', { hour12: false })} · ${formatEur(order.totalCents)}`}
              actions={
                <div className="flex flex-col items-start gap-2">
                  <IconButton label="View order" icon="open" onClick={() => setOpenId(order.id)} />
                  <StaffOrderActions
                    orderId={order.id}
                    email={order.email}
                    paymentMethod={order.paymentMethod}
                    remainingCents={order.totalCents - (order.refundedCents ?? 0)}
                    onDone={reload}
                  />
                </div>
              }
            >
              <p className="mt-2 text-sm">{order.name}</p>
              <p className="text-xs text-ink/45">
                {order.email ?? 'Walk-in'}
                {storeWide && order.cashierName ? ` · ${order.cashierName}` : ''}
                {` · ${ORDER_STATUS_LABEL[order.status] ?? order.status}`}
              </p>
            </JobCard>
          ))}
        >
          {rows.map((order) => (
            <tr key={order.id} className="hover:bg-ink/5">
              <Td>
                <button
                  type="button"
                  className="font-mono text-xs underline-offset-2 hover:underline"
                  onClick={() => setOpenId(order.id)}
                >
                  {order.ticket}
                </button>
              </Td>
              <Td muted>{new Date(order.createdAt).toLocaleString('en-IE', { hour12: false })}</Td>
              {storeWide ? <Td muted>{order.cashierName ?? 'Till'}</Td> : null}
              <Td>
                <span className="block">{order.name}</span>
                <span className="block text-xs text-ink/45">{order.email ?? 'Walk-in'}</span>
              </Td>
              <Td muted>{order.paymentMethod === 'CASH' ? 'Cash' : 'Card'}</Td>
              <Td>{formatEur(order.totalCents)}</Td>
              <Td muted>{ORDER_STATUS_LABEL[order.status] ?? order.status}</Td>
              <Td nowrap>
                <div className="flex items-start justify-end gap-0.5">
                  <IconButton label="View order" icon="open" onClick={() => setOpenId(order.id)} />
                  <StaffOrderActions
                    orderId={order.id}
                    email={order.email}
                    paymentMethod={order.paymentMethod}
                    remainingCents={order.totalCents - (order.refundedCents ?? 0)}
                    onDone={reload}
                  />
                </div>
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {openId ? (
        <OrderDetailModal
          loadPath={`/staff/orders/${openId}`}
          printPath={`/staff/orders/${openId}/print`}
          onClose={() => setOpenId('')}
        />
      ) : null}
    </div>
  );
}
