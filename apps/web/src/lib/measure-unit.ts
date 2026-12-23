'use client';

import { useEffect, useState } from 'react';
import type { MeasureUnit } from '@hijabigift/utils';

const KEY = 'hg_measure_unit';
const EVENT = 'hg-measure-unit';

export function useMeasureUnit() {
  const [unit, setUnitState] = useState<MeasureUnit>('cm');

  useEffect(() => {
    const stored = localStorage.getItem(KEY);
    if (stored === 'in' || stored === 'cm') setUnitState(stored);

    function onChange(event: Event) {
      const next = (event as CustomEvent<MeasureUnit>).detail;
      if (next === 'in' || next === 'cm') setUnitState(next);
    }

    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);

  function setUnit(next: MeasureUnit) {
    localStorage.setItem(KEY, next);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
    setUnitState(next);
  }

  return { unit, setUnit };
}
