import {
  ABAYA_JILBAB_CHART,
  DRESS_CHART,
  HIJAB_SPECS,
  formatHeightRange,
  formatMeasure,
  hijabSpecDetail,
  type MeasureUnit,
} from './size-guide';

export type SizeChartAudience = 'ADULT' | 'KIDS';

export type SizeChartColumnKind = 'measure' | 'height' | 'text';

export type SizeChartColumn = {
  key: string;
  label: string;
  kind: SizeChartColumnKind;
};

export type SizeChartRowValues = Record<string, number | string>;

export type SizeChartRowDto = {
  size: string;
  values: SizeChartRowValues;
};

export type SizeChartDto = {
  id?: string;
  categorySlug: string;
  audience: SizeChartAudience;
  title: string;
  intro?: string | null;
  guidance?: string | null;
  measurePhoto?: string | null;
  published?: boolean;
  sortOrder?: number;
  columns: SizeChartColumn[];
  rows: SizeChartRowDto[];
};

export const OVERLAY_CHART_COLUMNS: SizeChartColumn[] = [
  { key: 'bust', label: 'Bust', kind: 'measure' },
  { key: 'length', label: 'Length', kind: 'measure' },
  { key: 'sleeve', label: 'Sleeve', kind: 'measure' },
  { key: 'height', label: 'Fits height', kind: 'height' },
];

export const DRESS_CHART_COLUMNS: SizeChartColumn[] = [
  { key: 'bust', label: 'Bust', kind: 'measure' },
  { key: 'hip', label: 'Hip', kind: 'measure' },
  { key: 'length', label: 'Length', kind: 'measure' },
  { key: 'sleeve', label: 'Sleeve', kind: 'measure' },
  { key: 'height', label: 'Fits height', kind: 'height' },
];

export const PANJABI_CHART_COLUMNS: SizeChartColumn[] = [
  { key: 'chest', label: 'Chest', kind: 'measure' },
  { key: 'length', label: 'Length', kind: 'measure' },
  { key: 'sleeve', label: 'Sleeve', kind: 'measure' },
  { key: 'height', label: 'Fits height', kind: 'height' },
];

export const KHIMAR_CHART_COLUMNS: SizeChartColumn[] = [
  { key: 'length', label: 'Coverage', kind: 'text' },
  { key: 'height', label: 'Fits height', kind: 'height' },
];

export const HIJAB_CHART_COLUMNS: SizeChartColumn[] = [{ key: 'detail', label: 'Measurement', kind: 'text' }];

export const NIQAB_CHART_COLUMNS: SizeChartColumn[] = [{ key: 'detail', label: 'Fit', kind: 'text' }];

export function chartColumnsForCategory(slug?: string | null): SizeChartColumn[] {
  if (slug === 'dresses') return DRESS_CHART_COLUMNS.map((column) => ({ ...column }));
  if (slug === 'panjabis' || slug === 'panjabi') return PANJABI_CHART_COLUMNS.map((column) => ({ ...column }));
  if (slug === 'khimars') return KHIMAR_CHART_COLUMNS.map((column) => ({ ...column }));
  if (slug === 'hijabs') return HIJAB_CHART_COLUMNS.map((column) => ({ ...column }));
  if (slug === 'niqabs') return NIQAB_CHART_COLUMNS.map((column) => ({ ...column }));
  return OVERLAY_CHART_COLUMNS.map((column) => ({ ...column }));
}

export function formatChartCell(column: SizeChartColumn, value: number | string | undefined, unit: MeasureUnit = 'cm') {
  if (value == null || value === '') return '—';
  if (column.kind === 'height') return formatHeightRange(String(value), unit);
  if (column.kind === 'measure' && typeof value === 'number') return formatMeasure(value, unit);
  if (column.kind === 'measure' && typeof value === 'string' && value.includes('–')) return formatHeightRange(value, unit);
  return String(value);
}

export function selectedChartCopy(chart: SizeChartDto | null | undefined, size?: string, unit: MeasureUnit = 'cm') {
  if (!chart || !size || size === 'OS') return null;
  const row = chart.rows.find((item) => item.size === size);
  if (!row) return null;
  const ordered = [...chart.columns].sort((a, b) => Number(b.kind === 'height') - Number(a.kind === 'height'));
  const parts = ordered
    .map((column) => {
      const formatted = formatChartCell(column, row.values[column.key], unit);
      if (formatted === '—') return null;
      const label = column.kind === 'height' ? 'Recommended height' : column.label.toLowerCase();
      return `${label} ${formatted}`;
    })
    .filter(Boolean);
  return parts.length ? `${parts.join(' · ')}.` : null;
}

export function chartHint(chart: SizeChartDto | null | undefined, returnDays = 14) {
  if (chart?.guidance?.trim()) return chart.guidance.trim();
  if (chart?.intro?.trim()) return chart.intro.trim();
  return `One size. Try on in Dublin if you are unsure; keep tags on for ${returnDays}-day returns.`;
}

function overlayRows() {
  return ABAYA_JILBAB_CHART.map((row) => ({
    size: row.size,
    values: { bust: row.bust, length: row.length, sleeve: row.sleeve, height: row.height },
  }));
}

export function starterSizeCharts(): SizeChartDto[] {
  const overlayIntro = 'House garment measurements. Start with height, then confirm bust. Between sizes, take the larger.';
  return [
    {
      categorySlug: 'abayas',
      audience: 'ADULT',
      title: 'Abayas',
      intro: overlayIntro,
      guidance: 'Floor-length overlay. Height is the first guide for length.',
      published: true,
      sortOrder: 1,
      columns: OVERLAY_CHART_COLUMNS,
      rows: overlayRows(),
    },
    {
      categorySlug: 'jilbabs',
      audience: 'ADULT',
      title: 'Jilbabs',
      intro: overlayIntro,
      guidance: 'Prayer overlay. Use the same height and bust guide as abayas.',
      published: true,
      sortOrder: 2,
      columns: OVERLAY_CHART_COLUMNS,
      rows: overlayRows(),
    },
    {
      categorySlug: 'burkas',
      audience: 'ADULT',
      title: 'Burkas',
      intro: 'Starting house measurements for open-front burkas. Edit these rows in Admin when the supplier chart arrives.',
      guidance: 'Height is the first guide for length. Confirm bust on the outer piece.',
      published: true,
      sortOrder: 3,
      columns: OVERLAY_CHART_COLUMNS,
      rows: overlayRows(),
    },
    {
      categorySlug: 'dresses',
      audience: 'ADULT',
      title: 'Dresses',
      intro: 'Modest calf-length dresses. Height helps with length; confirm bust and hip.',
      guidance: 'Between sizes, take the larger.',
      published: true,
      sortOrder: 4,
      columns: DRESS_CHART_COLUMNS,
      rows: DRESS_CHART.map((row) => ({
        size: row.size,
        values: {
          bust: row.bust,
          hip: row.hip,
          length: row.length,
          sleeve: row.sleeve,
          height: ABAYA_JILBAB_CHART.find((item) => item.size === row.size)?.height ?? '',
        },
      })),
    },
    {
      categorySlug: 'khimars',
      audience: 'ADULT',
      title: 'Khimars',
      intro: 'Khimars are one size. A shoulder khimar sits over an abaya. A long khimar falls toward the knee.',
      guidance: 'Taller wearers who want more coverage should choose the long khimar.',
      published: true,
      sortOrder: 5,
      columns: KHIMAR_CHART_COLUMNS,
      rows: [
        { size: 'Shoulder', values: { length: 'Shoulder length', height: '150–175' } },
        { size: 'Long', values: { length: 'Knee length', height: '155–178' } },
      ],
    },
    {
      categorySlug: 'hijabs',
      audience: 'ADULT',
      title: 'Hijabs',
      intro: 'Scarf measurements. Body height does not choose a hijab size.',
      guidance: 'One size. Instant jersey stretches to the head measurement shown.',
      published: true,
      sortOrder: 6,
      columns: HIJAB_CHART_COLUMNS,
      rows: HIJAB_SPECS.map((item) => ({ size: item.name, values: { detail: hijabSpecDetail(item, 'cm') } })),
    },
    {
      categorySlug: 'niqabs',
      audience: 'ADULT',
      title: 'Niqabs',
      intro: 'Niqabs are one size. Body height does not choose the size.',
      guidance: 'A half niqab sits under the eyes. A full niqab covers the face below the eyes.',
      published: true,
      sortOrder: 7,
      columns: NIQAB_CHART_COLUMNS,
      rows: [{ size: 'OS', values: { detail: 'One size, ties at the crown.' } }],
    },
  ];
}

export function findSizeChart(
  charts: SizeChartDto[],
  categorySlug?: string | null,
  audience: SizeChartAudience = 'ADULT',
) {
  if (!categorySlug) return null;
  return (
    charts.find((chart) => chart.categorySlug === categorySlug && chart.audience === audience) ??
    charts.find((chart) => chart.categorySlug === categorySlug) ??
    null
  );
}
