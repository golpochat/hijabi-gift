'use client';

import type { MeasureUnit } from '@hijabigift/utils';

function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-full border px-3 py-2 text-sm ${
    active ? 'border-accent bg-accent/15' : 'border-ink/15 hover:border-accent'
  }`;
}

export function MeasureUnitToggle({
  unit,
  onChange,
}: {
  unit: MeasureUnit;
  onChange: (unit: MeasureUnit) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label="Measurement unit">
      <button type="button" className={chipClass(unit === 'cm')} aria-pressed={unit === 'cm'} onClick={() => onChange('cm')}>
        cm
      </button>
      <button type="button" className={chipClass(unit === 'in')} aria-pressed={unit === 'in'} onClick={() => onChange('in')}>
        in
      </button>
    </div>
  );
}
