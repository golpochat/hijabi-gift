import { describe, expect, it } from 'vitest';
import {
  ABAYA_JILBAB_CHART,
  CATALOG_SIZES,
  DRESS_CHART,
  GARMENT_LETTER_SIZES,
  HIJAB_SPECS,
  catalogSizeLabel,
  chartColumnsForCategory,
  formatHeightRange,
  formatMeasure,
  hijabSpecDetail,
  parseSizeGuideSection,
  selectedChartCopy,
  selectedSizeGuideCopy,
  sizeGuideHref,
  sizeHintForCategory,
  starterSizeCharts,
} from '@hijabigift/utils';

describe('size guide', () => {
  it('covers every catalog letter size and labels OS as one size', () => {
    expect(CATALOG_SIZES).toEqual(['OS', ...GARMENT_LETTER_SIZES]);
    expect(ABAYA_JILBAB_CHART.map((row) => row.size)).toEqual([...GARMENT_LETTER_SIZES]);
    expect(DRESS_CHART.map((row) => row.size)).toEqual([...GARMENT_LETTER_SIZES]);
    expect(catalogSizeLabel('OS')).toBe('One size');
    expect(catalogSizeLabel('M')).toBe('M');
  });

  it('keeps overlay pieces longer and roomier than dresses', () => {
    const overlayS = ABAYA_JILBAB_CHART.find((row) => row.size === 'S');
    const dressS = DRESS_CHART.find((row) => row.size === 'S');
    expect(overlayS?.bust).toBeGreaterThanOrEqual(100);
    expect(overlayS?.length).toBeGreaterThan(dressS?.length ?? 0);
    expect(dressS?.hip).toBeGreaterThan(dressS?.bust ?? 0);
  });

  it('matches the hijab SKUs and PDP hints', () => {
    expect(HIJAB_SPECS.map((row) => hijabSpecDetail(row)).join(' ')).toMatch(/180 cm × 70 cm/);
    expect(HIJAB_SPECS.map((row) => hijabSpecDetail(row)).join(' ')).toMatch(/90 cm × 90 cm/);
    expect(HIJAB_SPECS.map((row) => hijabSpecDetail(row)).join(' ')).toMatch(/54–60 cm/);
    expect(sizeHintForCategory('hijabs')).toMatch(/180 cm × 70 cm/);
    expect(sizeHintForCategory('dresses')).toMatch(/calf/);
    expect(sizeHintForCategory('niqabs', 14)).toMatch(/14-day/);
  });

  it('maps categories to guide sections and selected-size measurements', () => {
    expect(parseSizeGuideSection('jilbabs')).toBe('abayas');
    expect(parseSizeGuideSection('dresses')).toBe('dresses');
    expect(parseSizeGuideSection('accessories')).toBe('one-size');
    expect(sizeGuideHref('abayas')).toBe('/size-guide?category=abayas');
    expect(selectedSizeGuideCopy('abayas', 'M')).toMatch(/160–168 cm/);
    expect(selectedSizeGuideCopy('abayas', 'M')).toMatch(/108 cm/);
    expect(selectedSizeGuideCopy('dresses', 'M')).toMatch(/hip 106 cm/);
    expect(selectedSizeGuideCopy('hijabs', 'OS')).toBeNull();
  });

  it('formats garment measurements in centimetres or inches', () => {
    expect(formatMeasure(102, 'cm')).toBe('102 cm');
    expect(formatMeasure(102, 'in')).toBe('40.2 in');
    expect(formatHeightRange('160–168', 'cm')).toBe('160–168 cm');
    expect(formatHeightRange('160–168', 'in')).toBe(`5'3"–5'6"`);
    expect(selectedSizeGuideCopy('abayas', 'M', 'in')).toMatch(/5'3"–5'6"/);
    expect(selectedSizeGuideCopy('abayas', 'M', 'in')).toMatch(/42.5 in/);
    expect(sizeHintForCategory('hijabs', 14, 'in')).toMatch(/70.9 in × 27.6 in/);
  });

  it('starts product size copy with recommended height and picks category columns', () => {
    const burkas = starterSizeCharts().find((chart) => chart.categorySlug === 'burkas');
    expect(selectedChartCopy(burkas, 'S')).toMatch(/^Recommended height 155–163 cm/);
    expect(selectedChartCopy(burkas, 'S', 'in')).toMatch(/^Recommended height 5'1"–5'4"/);
    expect(chartColumnsForCategory('panjabis').map((column) => column.key)).toEqual([
      'chest',
      'length',
      'sleeve',
      'height',
    ]);
    expect(chartColumnsForCategory('dresses').some((column) => column.key === 'hip')).toBe(true);
  });
});
