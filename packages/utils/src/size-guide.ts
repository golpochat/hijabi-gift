import { CATALOG_SIZES } from './style-catalog';

/** Letter sizes used on overlay and dress garments. OS is one-size accessories. */
export const GARMENT_LETTER_SIZES = CATALOG_SIZES.filter((size) => size !== 'OS');

export function catalogSizeLabel(size: string) {
  return size === 'OS' ? 'One size' : size;
}

export type MeasureUnit = 'cm' | 'in';

export function cmToInches(value: number) {
  return Math.round((value / 2.54) * 10) / 10;
}

export function formatMeasure(value: number, unit: MeasureUnit = 'cm') {
  return unit === 'in' ? `${cmToInches(value)} in` : `${value} cm`;
}

export function formatMeasureRange(range: string, unit: MeasureUnit = 'cm') {
  const parts = range.split('–');
  const start = Number(parts[0]);
  const end = Number(parts[1]);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return unit === 'in' ? `${range} in` : `${range} cm`;
  return unit === 'in' ? `${cmToInches(start)}–${cmToInches(end)} in` : `${range} cm`;
}

/** Body height in inches uses feet and inches, e.g. 5'3". Garment lengths stay in inches. */
export function cmToFeetInches(value: number) {
  const totalInches = Math.round(value / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

export function formatHeight(value: number, unit: MeasureUnit = 'cm') {
  return unit === 'in' ? cmToFeetInches(value) : `${value} cm`;
}

export function formatHeightRange(range: string, unit: MeasureUnit = 'cm') {
  const parts = range.split('–');
  const start = Number(parts[0]);
  const end = Number(parts[1]);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return unit === 'in' ? range : `${range} cm`;
  return unit === 'in' ? `${cmToFeetInches(start)}–${cmToFeetInches(end)}` : `${range} cm`;
}

export function cm(value: number) {
  return formatMeasure(value, 'cm');
}

export type OverlaySizeRow = {
  size: string;
  bust: number;
  length: number;
  sleeve: number;
  /** Recommended height range in cm, flats. */
  height: string;
};

export type DressSizeRow = {
  size: string;
  bust: number;
  hip: number;
  length: number;
  sleeve: number;
};

/**
 * House garment chart for abayas and jilbabs (modest overlay).
 * Bust is laid-flat doubled. Not an EN 13402 body-size chart.
 */
export const ABAYA_JILBAB_CHART: OverlaySizeRow[] = [
  { size: 'XS', bust: 96, length: 137, sleeve: 57, height: '150–157' },
  { size: 'S', bust: 102, length: 140, sleeve: 58, height: '155–163' },
  { size: 'M', bust: 108, length: 142, sleeve: 59, height: '160–168' },
  { size: 'L', bust: 114, length: 145, sleeve: 60, height: '165–173' },
  { size: 'XL', bust: 122, length: 147, sleeve: 61, height: '170–178' },
  { size: 'XXL', bust: 130, length: 150, sleeve: 62, height: '175–183' },
];

/** Modest calf-length dresses. Shorter than floor-length overlay pieces. */
export const DRESS_CHART: DressSizeRow[] = [
  { size: 'XS', bust: 88, hip: 96, length: 118, sleeve: 57 },
  { size: 'S', bust: 92, hip: 100, length: 120, sleeve: 58 },
  { size: 'M', bust: 98, hip: 106, length: 122, sleeve: 59 },
  { size: 'L', bust: 104, hip: 112, length: 124, sleeve: 60 },
  { size: 'XL', bust: 112, hip: 120, length: 126, sleeve: 61 },
  { size: 'XXL', bust: 120, hip: 128, length: 128, sleeve: 62 },
];

export const HIJAB_SPECS = [
  { name: 'Everyday chiffon', kind: 'rectangle' as const, width: 180, height: 70 },
  { name: 'Satin square', kind: 'square' as const, size: 90 },
  { name: 'Jersey instant', kind: 'head' as const, min: 54, max: 60 },
] as const;

export function hijabSpecDetail(item: (typeof HIJAB_SPECS)[number], unit: MeasureUnit = 'cm') {
  if (item.kind === 'rectangle') {
    return `${formatMeasure(item.width, unit)} × ${formatMeasure(item.height, unit)} rectangle.`;
  }
  if (item.kind === 'square') {
    return `${formatMeasure(item.size, unit)} × ${formatMeasure(item.size, unit)}.`;
  }
  return `One size; stretch cap fits a ${formatMeasureRange(`${item.min}–${item.max}`, unit)} head.`;
}

export const SIZE_GUIDE_SECTIONS = [
  { id: 'abayas', label: 'Abayas and jilbabs' },
  { id: 'dresses', label: 'Dresses' },
  { id: 'hijabs', label: 'Hijabs' },
  { id: 'one-size', label: 'One size' },
] as const;

export type SizeGuideSection = (typeof SIZE_GUIDE_SECTIONS)[number]['id'];

export const SIZE_GUIDE_INTRO =
  'House garment measurements, not EU clothing body sizes. Abayas and jilbabs are modest overlays, so garment bust is larger than a fitted dress. If you are between sizes, take the larger.';

export const SIZE_GUIDE_GUIDANCE =
  'These charts are general house guidance. Height helps with length on abayas and jilbabs. If your bust or hip is larger than the garment measurement, or you prefer a looser modest fit, choose the larger size. When unsure, visit Dublin collection or use the return window.';

export const SIZE_GUIDE_HEIGHT_NOTE =
  'When a chart lists a height range, start with your height in flats. Then confirm the garment measurements. If those point to different sizes, take the larger. If you sit between two height ranges, take the larger.';

export const SIZE_GUIDE_MEASURE_TILES = [
  {
    id: 'length',
    number: 1,
    title: 'Garment length',
    body: 'Shoulder seam to the hem. This is the abaya or jilbab size on the chart.',
  },
  {
    id: 'height',
    number: 2,
    title: 'Height',
    body: 'Top of the head to the floor, standing in flats. First guide for overlay length.',
  },
  {
    id: 'bust',
    number: 3,
    title: 'Bust',
    body: 'Fullest part of the chest. Tape level, not tight. Compare with garment bust.',
  },
  {
    id: 'hip',
    number: 4,
    title: 'Hip',
    body: 'Dresses: fullest part of the hips, over the underwear you will wear.',
  },
  {
    id: 'sleeve',
    number: 5,
    title: 'Sleeve',
    body: 'Shoulder seam to cuff. Longer arm? Take the larger size.',
  },
] as const;

export const SIZE_GUIDE_MEASURE_STEPS = SIZE_GUIDE_MEASURE_TILES.map((tile) => `${tile.title}: ${tile.body}`);

export const ONE_SIZE_COPY =
  'Niqabs, khimars, prayer sets, undercaps, magnets, and pins are one size (shown as OS on SKUs). Khimars have a snug cap; if you wear a large bun, choose the long khimar.';

export function sizeGuideReturnsCopy(city: string, days: number) {
  return `${city} collection: try on in person. Ireland delivery: keep tags on for the ${days}-day return window.`;
}

export function sizeGuideSectionForCategory(categorySlug?: string | null): SizeGuideSection {
  if (categorySlug === 'dresses') return 'dresses';
  if (categorySlug === 'hijabs') return 'hijabs';
  if (
    categorySlug === 'niqabs' ||
    categorySlug === 'khimars' ||
    categorySlug === 'prayer-sets' ||
    categorySlug === 'undercaps' ||
    categorySlug === 'accessories' ||
    categorySlug === 'one-size'
  ) {
    return 'one-size';
  }
  return 'abayas';
}

export function parseSizeGuideSection(value?: string | null): SizeGuideSection {
  if (SIZE_GUIDE_SECTIONS.some((item) => item.id === value)) return value as SizeGuideSection;
  return sizeGuideSectionForCategory(value);
}

export function sizeGuideHref(categorySlug?: string | null, audience?: string | null) {
  const params = new URLSearchParams();
  if (categorySlug) params.set('category', categorySlug);
  if (audience === 'KIDS') params.set('audience', 'kids');
  const query = params.toString();
  return query ? `/size-guide?${query}` : '/size-guide';
}

export function selectedSizeGuideCopy(categorySlug?: string, size?: string, unit: MeasureUnit = 'cm') {
  if (!size || size === 'OS') return null;
  if (categorySlug === 'abayas' || categorySlug === 'jilbabs') {
    const row = ABAYA_JILBAB_CHART.find((item) => item.size === size);
    if (!row) return null;
    return `Recommended height ${formatHeightRange(row.height, unit)} · garment bust ${formatMeasure(row.bust, unit)} · length ${formatMeasure(row.length, unit)}.`;
  }
  if (categorySlug === 'dresses') {
    const row = DRESS_CHART.find((item) => item.size === size);
    if (!row) return null;
    return `Garment bust ${formatMeasure(row.bust, unit)} · hip ${formatMeasure(row.hip, unit)} · length ${formatMeasure(row.length, unit)}.`;
  }
  return null;
}

export function sizeHintForCategory(categorySlug?: string, returnDays = 14, unit: MeasureUnit = 'cm') {
  if (categorySlug === 'hijabs') {
    return `One size. Chiffon ${formatMeasure(180, unit)} × ${formatMeasure(70, unit)}; satin square ${formatMeasure(90, unit)}. Instant jersey fits a ${formatMeasureRange('54–60', unit)} head.`;
  }
  if (categorySlug === 'abayas' || categorySlug === 'jilbabs') {
    return 'Cut modest and slightly generous. Start with height, then confirm bust. Between sizes? Take the larger.';
  }
  if (categorySlug === 'dresses') {
    return 'Modest calf length with ease through the hip. Between sizes? Take the larger.';
  }
  return `One size. Try on in Dublin if you are unsure; keep tags on for ${returnDays}-day returns.`;
}
