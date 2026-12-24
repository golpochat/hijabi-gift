'use client';

import { useState } from 'react';
import { scanMatchesVariant } from '@hijabigift/utils';
import { Field, PrimaryButton, SecondaryButton, fieldClass } from '@/components/dashboard-ui';
import { ScanField } from '@/components/scan-field';

export type ReceiveLine = {
  id: string;
  quantity: number;
  receivedQty: number;
  variant: { sku: string; barcode?: string | null };
};

export function PoReceiveForm({
  lines,
  busy,
  onSubmit,
  onCancel,
}: {
  lines: ReceiveLine[];
  busy?: boolean;
  onSubmit: (rows: { lineId: string; quantity: number }[]) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [recvQty, setRecvQty] = useState<Record<string, string>>(() => {
    const qty: Record<string, string> = {};
    for (const line of lines) qty[line.id] = String(Math.max(0, line.quantity - line.receivedQty));
    return qty;
  });
  const [scan, setScan] = useState('');
  const [scanNote, setScanNote] = useState('');
  const [error, setError] = useState('');

  function applyScan(code: string) {
    const needle = code.trim();
    if (!needle) return;
    const line = lines.find((row) => scanMatchesVariant(needle, { sku: row.variant.sku, barcode: row.variant.barcode }));
    if (!line) {
      setScanNote('');
      setError(`${needle} is not on this purchase order.`);
      return;
    }
    const open = Math.max(0, line.quantity - line.receivedQty);
    setRecvQty((prev) => {
      const current = Math.max(0, Math.floor(Number(prev[line.id] || 0)));
      const next = Math.min(open, current + 1);
      return { ...prev, [line.id]: String(next) };
    });
    setError('');
    setScanNote(`${line.variant.sku} counted.`);
    setScan('');
  }

  async function submit() {
    const rows = lines
      .map((line) => ({ lineId: line.id, quantity: Math.floor(Number(recvQty[line.id] || 0)) }))
      .filter((row) => row.quantity > 0);
    if (!rows.length) {
      setError('Enter or scan at least one unit to receive.');
      return;
    }
    setError('');
    await onSubmit(rows);
  }

  return (
    <div>
      <p className="mb-3 text-sm text-ink/70">
        Scan a SKU or barcode to add one unit. Typed quantities still work. Leave a line at 0 to keep it open.
      </p>
      <div className="mb-4">
        <ScanField
          value={scan}
          onChange={setScan}
          onScan={applyScan}
          placeholder="Scan barcode or SKU"
          ariaLabel="Scan a purchase order SKU or barcode"
          autoFocus
        />
      </div>
      <div className="mb-3">
        <SecondaryButton
          type="button"
          onClick={() => {
            const qty: Record<string, string> = {};
            for (const line of lines) qty[line.id] = '0';
            setRecvQty(qty);
            setScanNote('Counts cleared. Scan each piece as it arrives.');
          }}
        >
          Count from zero
        </SecondaryButton>
      </div>
      {scanNote ? <p className="mb-3 text-sm text-ink/70">{scanNote}</p> : null}
      {error ? (
        <p className="mb-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <div className="space-y-3">
        {lines.map((line) => {
          const open = Math.max(0, line.quantity - line.receivedQty);
          return (
            <Field key={line.id} label={`${line.variant.sku} · open ${open}`}>
              <input
                className={fieldClass}
                inputMode="numeric"
                value={recvQty[line.id] ?? '0'}
                onChange={(e) => setRecvQty((prev) => ({ ...prev, [line.id]: e.target.value }))}
              />
            </Field>
          );
        })}
      </div>
      <div className="mt-4 flex gap-2">
        <PrimaryButton type="button" disabled={busy} onClick={() => void submit()}>
          Receive
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onCancel}>
          Cancel
        </SecondaryButton>
      </div>
    </div>
  );
}
