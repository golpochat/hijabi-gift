export type ProductStatus = 'coming-soon' | 'sold-out';

const LABEL: Record<ProductStatus, string> = {
  'coming-soon': 'Coming soon',
  'sold-out': 'Sold out',
};

export function ProductStatusBadge({
  status,
  size = 'tile',
}: {
  status: ProductStatus;
  size?: 'tile' | 'pdp';
}) {
  return (
    <span
      className={`absolute rounded-full bg-primary/90 text-cream ${
        size === 'pdp' ? 'left-4 top-4 px-4 py-1.5 text-sm tracking-wide' : 'left-3 top-3 px-3 py-1 text-xs'
      }`}
    >
      {LABEL[status]}
    </span>
  );
}

export function ProductStatusChip({
  status,
  detail,
}: {
  status: ProductStatus;
  detail?: string | null;
}) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-2" aria-label={detail ? `${LABEL[status]}, ${detail}` : LABEL[status]}>
      <span className="inline-flex rounded-full bg-primary px-3 py-1 text-xs uppercase tracking-wider text-cream">
        {LABEL[status]}
      </span>
      {detail ? <span className="text-sm text-ink/60">{detail}</span> : null}
    </p>
  );
}
