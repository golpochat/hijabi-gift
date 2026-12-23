'use client';

import { useEffect, useState } from 'react';
import { API } from '@/lib/api';
import {
  findSizeChart,
  starterSizeCharts,
  type SizeChartAudience,
  type SizeChartDto,
} from '@hijabigift/utils';

export function useSizeChart(categorySlug?: string, audience: SizeChartAudience = 'ADULT') {
  const [charts, setCharts] = useState<SizeChartDto[]>(starterSizeCharts());

  useEffect(() => {
    let cancelled = false;
    fetch(`${API}/catalog/size-charts`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((payload: SizeChartDto[]) => {
        if (!cancelled && Array.isArray(payload) && payload.length) setCharts(payload);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return findSizeChart(charts, categorySlug, audience);
}
