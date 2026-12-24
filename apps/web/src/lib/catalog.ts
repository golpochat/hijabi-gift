import { formatEur, unwrapCatalogList, type CatalogList } from '@hijabigift/utils';
import { api, type ProductCard } from '@/lib/api';

export type CatalogOk<T> = { ok: true; data: T };
export type CatalogErr = { ok: false };
export type CatalogResult<T> = CatalogOk<T> | CatalogErr;

export type Category = { slug: string; name: string };
export type Collection = {
  slug: string;
  name: string;
  description?: string | null;
  inNav?: boolean;
  bannerPath?: string | null;
  sortOrder?: number;
};

export async function loadCatalog<T>(path: string): Promise<CatalogResult<T>> {
  try {
    return { ok: true, data: await api<T>(path) };
  } catch {
    return { ok: false };
  }
}

export async function loadCatalogPage(path: string): Promise<CatalogResult<CatalogList<ProductCard>>> {
  const result = await loadCatalog<unknown>(path);
  if (!result.ok) return result;
  return { ok: true, data: unwrapCatalogList<ProductCard>(result.data) };
}

export async function loadAllCatalogProducts(): Promise<CatalogResult<ProductCard[]>> {
  const items: ProductCard[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 50; page += 1) {
    const qs = new URLSearchParams({ limit: '48' });
    if (cursor) qs.set('cursor', cursor);
    const result = await loadCatalogPage(`/catalog/products?${qs.toString()}`);
    if (!result.ok) return page === 0 ? result : { ok: true, data: items };
    items.push(...result.data.items);
    if (!result.data.nextCursor) return { ok: true, data: items };
    cursor = result.data.nextCursor;
  }
  return { ok: true, data: items };
}

export function variantPriceRange(variants: { priceCents: number }[]) {
  const prices = variants.map((variant) => variant.priceCents).filter((n) => Number.isFinite(n));
  if (!prices.length) return { min: 0, max: 0, mixed: false };
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { min, max, mixed: min !== max };
}

export function saleCompareAt(priceCents: number, compareAtCents?: number | null) {
  return compareAtCents != null && compareAtCents > priceCents ? compareAtCents : null;
}

export function catalogPriceLabel(variants: { priceCents: number; compareAtCents?: number | null }[]) {
  const { min, mixed } = variantPriceRange(variants);
  return mixed ? `from ${formatEur(min)}` : formatEur(min);
}

export function catalogCompareAtLabel(variants: { priceCents: number; compareAtCents?: number | null }[]) {
  const { min } = variantPriceRange(variants);
  const sale = variants.find((variant) => variant.priceCents === min && saleCompareAt(variant.priceCents, variant.compareAtCents));
  return sale ? formatEur(sale.compareAtCents as number) : null;
}

export function groupVariantsBySize<T extends { size: string }>(variants: T[]) {
  const groups = new Map<string, T[]>();
  for (const variant of variants) {
    const list = groups.get(variant.size) ?? [];
    list.push(variant);
    groups.set(variant.size, list);
  }
  return [...groups.entries()];
}

export function collectionHero(row: Collection) {
  return row.bannerPath ? { src: row.bannerPath, alt: row.name } : null;
}

export function featuredCollection(rows: Collection[]) {
  return rows.find((row) => row.inNav) ?? rows[0] ?? null;
}

export function featuredProducts(products: ProductCard[], slugs: string[], take = 6) {
  const picked = slugs.map((slug) => products.find((p) => p.slug === slug)).filter((p): p is ProductCard => Boolean(p));
  if (picked.length) return picked.slice(0, take);
  return products.slice(0, take);
}
