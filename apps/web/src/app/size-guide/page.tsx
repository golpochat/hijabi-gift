import { pageMeta } from '@/lib/page-meta';
import { SizeGuideDesk } from '@/components/size-guide-desk';
import { api } from '@/lib/api';
import { starterSizeCharts, type SizeChartDto } from '@hijabigift/utils';

export const metadata = pageMeta(
  'Size guide',
  'House garment measurements for Hijabi Gift. Charts can be updated by category and audience.',
  undefined,
  { path: '/size-guide' },
);

export default async function SizeGuidePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; audience?: string }>;
}) {
  const { category, audience } = await searchParams;
  let charts: SizeChartDto[];
  try {
    charts = await api<SizeChartDto[]>('/catalog/size-charts');
  } catch {
    charts = starterSizeCharts();
  }
  if (!charts.length) charts = starterSizeCharts();
  return <SizeGuideDesk category={category} audience={audience} charts={charts} />;
}
