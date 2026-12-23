'use client';

import { encodeCode128Modules, qrModules } from '@hijabigift/utils';

export function Code128Mark({ value, label }: { value: string; label?: string }) {
  const modules = encodeCode128Modules(value);
  return (
    <svg
      viewBox={`0 0 ${modules.length} 40`}
      className="h-12 w-full"
      role="img"
      aria-label={label ?? value}
    >
      {modules.map((on, i) =>
        on ? <rect key={i} x={i} y={0} width={1} height={40} className="fill-ink" /> : null,
      )}
    </svg>
  );
}

export function QrMark({ value, label, className }: { value: string; label?: string; className?: string }) {
  const grid = qrModules(value);
  const n = grid.length;
  const quiet = 4;
  const size = n + quiet * 2;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className={className ?? 'h-24 w-24'}
      role="img"
      aria-label={label ?? 'QR code'}
    >
      <rect width={size} height={size} className="fill-white" />
      {grid.flatMap((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect key={`${r}-${c}`} x={c + quiet} y={r + quiet} width={1} height={1} className="fill-ink" />
          ) : null,
        ),
      )}
    </svg>
  );
}
