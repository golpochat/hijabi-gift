'use client';

import { useState } from 'react';
import { API, apiErrorMessage } from '@/lib/api';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { DataTable, IconButton, JobCard, Modal, Td } from '@/components/dashboard-ui';
import { PoReceiveForm, type ReceiveLine } from '@/components/po-receive';

type Shipment = { id: string; status: string; tracking: string | null };
type InboundPo = {
  id: string;
  monthBucket: string;
  status: string;
  supplier: { name: string };
  lines: ReceiveLine[];
  shipments: Shipment[];
};

function inboundOf(po: InboundPo) {
  return po.shipments.find((row) => row.status !== 'RECEIVED');
}

export default function StaffReceive() {
  const { data, error, loading, reload } = useConsoleQuery<InboundPo[]>(
    '/staff/procurement/inbound',
    'Could not load inbound purchase orders',
  );
  const [receiving, setReceiving] = useState<InboundPo | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const rows = data ?? [];

  async function submit(lines: { lineId: string; quantity: number }[]) {
    if (!receiving) return;
    const inbound = inboundOf(receiving);
    if (!inbound) return;
    setBusy(true);
    setActionError('');
    const res = await fetch(`${API}/staff/procurement/shipments/${inbound.id}/receive`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setActionError(apiErrorMessage(payload, 'Could not receive this shipment.'));
      return;
    }
    setReceiving(null);
    reload();
  }

  return (
    <div>
      <PageHeader
        title="Receive stock"
        description="Scan inbound purchase orders onto the warehouse. Admin still marks the PO ordered and adds tracking."
      />
      {actionError ? (
        <p className="mb-4 text-sm text-red-700" role="alert">
          {actionError}
        </p>
      ) : null}
      <ConsoleSection
        loading={loading}
        error={error}
        onRetry={reload}
        empty={rows.length === 0}
        emptyTitle="Nothing waiting to receive"
        emptyBody="When a purchase order is in transit, it appears here for scan receive."
      >
        <DataTable
          headers={['Month', 'Supplier', 'Lines', 'Action']}
          cards={rows.map((po) => (
            <JobCard
              key={po.id}
              title={po.supplier.name}
              meta={`${po.monthBucket} · ${po.status.replaceAll('_', ' ')}`}
              actions={<IconButton label="Receive stock" icon="pack" onClick={() => setReceiving(po)} />}
            >
              <p className="mt-2 text-xs text-ink/55">
                {po.lines.map((line) => `${line.variant.sku} ${line.receivedQty}/${line.quantity}`).join(' · ')}
              </p>
            </JobCard>
          ))}
        >
          {rows.map((po) => (
            <tr key={po.id} className="hover:bg-ink/5">
              <Td>{po.monthBucket}</Td>
              <Td>{po.supplier.name}</Td>
              <Td muted>
                {po.lines.map((line) => (
                  <span key={line.id} className="block text-xs">
                    {line.variant.sku} · {line.receivedQty}/{line.quantity}
                  </span>
                ))}
              </Td>
              <Td nowrap>
                <IconButton label="Receive stock" icon="pack" onClick={() => setReceiving(po)} />
              </Td>
            </tr>
          ))}
        </DataTable>
      </ConsoleSection>
      {receiving ? (
        <Modal title="Receive stock" onClose={() => setReceiving(null)}>
          <PoReceiveForm
            lines={receiving.lines}
            busy={busy}
            onSubmit={(lines) => void submit(lines)}
            onCancel={() => setReceiving(null)}
          />
        </Modal>
      ) : null}
    </div>
  );
}
