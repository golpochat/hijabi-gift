import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATALOG_COLORS, CATALOG_SIZES } from '@hijabigift/utils';
import { shopPriceBlurb } from '@hijabigift/config';
import { CatalogEmpty, CatalogError } from '@/components/catalog-state';
import { ShopFiltersBar } from '@/components/shop-filters';
import { ShopMoreGrid } from '@/components/shop-more-grid';
import { loadCatalog, loadCatalogPage, type Category } from '@/lib/catalog';
import { shopHref, type ShopFilters } from '@/lib/shop';
import type { ProductCard } from '@/lib/api';

export type { ShopFilters };
export { shopHref };

function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-full border px-4 py-2.5 text-sm no-underline ${
    active ? 'border-accent bg-accent/15' : 'border-ink/15 hover:border-accent'
  }`;
}

function orderedOptions(values: Iterable<string>, preferred: readonly string[]) {
  const remaining = new Set([...values].filter(Boolean));
  const ordered = preferred.filter((item) => remaining.delete(item));
  return [...ordered, ...[...remaining].sort((a, b) => a.localeCompare(b, 'en-IE'))];
}

async function loadShopFacets(category?: string, q?: string, collection?: string) {
  const sizes = new Set<string>();
  const colors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const qs = new URLSearchParams();
    if (collection) qs.set('collection', collection);
    if (category) qs.set('category', category);
    if (q) qs.set('q', q);
    qs.set('limit', '48');
    if (cursor) qs.set('cursor', cursor);
    const result = await loadCatalogPage(`/catalog/products?${qs.toString()}`);
    if (!result.ok) {
      return {
        sizes: [...CATALOG_SIZES],
        colors: [...CATALOG_COLORS],
      };
    }
    for (const product of result.data.items as ProductCard[]) {
      for (const variant of product.variants) {
        if (variant.size) sizes.add(variant.size);
        if (variant.color) colors.add(variant.color);
      }
    }
    if (!result.data.nextCursor) break;
    cursor = result.data.nextCursor;
  }
  return {
    sizes: sizes.size ? orderedOptions(sizes, CATALOG_SIZES) : [...CATALOG_SIZES],
    colors: colors.size ? orderedOptions(colors, CATALOG_COLORS) : [...CATALOG_COLORS],
  };
}

export async function ShopView(filters: ShopFilters & { hideIntro?: boolean }) {
  const { collection, category, q, size, color, inStock, occasion, audience, sort, hideIntro } = filters;
  const qs = new URLSearchParams();
  if (collection) qs.set('collection', collection);
  if (category) qs.set('category', category);
  if (q) qs.set('q', q);
  if (size) qs.set('size', size);
  if (color) qs.set('color', color);
  if (inStock === '1' || inStock === 'true') qs.set('inStock', '1');
  if (occasion) qs.set('occasion', occasion);
  if (audience) qs.set('audience', audience);
  if (sort) qs.set('sort', sort);
  const query = qs.toString();
  const [productsResult, categoriesResult, facets] = await Promise.all([
    loadCatalogPage(`/catalog/products${query ? `?${query}` : ''}`),
    loadCatalog<Category[]>('/catalog/categories'),
    loadShopFacets(category, q, collection),
  ]);

  const categories = categoriesResult.ok ? categoriesResult.data : [];
  if (category && categoriesResult.ok && !categories.some((c) => c.slug === category)) {
    notFound();
  }

  const currentName = categories.find((c) => c.slug === category)?.name;
  const sizes = filters.size && !facets.sizes.includes(filters.size) ? [...facets.sizes, filters.size] : facets.sizes;
  const colors =
    filters.color && !facets.colors.some((item) => item.toLowerCase() === filters.color?.toLowerCase())
      ? [...facets.colors, filters.color]
      : facets.colors;

  return (
    <div>
      {hideIntro ? null : (
        <>
          <h1 className="font-serif text-4xl">{currentName ?? 'Shop'}</h1>
          <p className="mt-2 text-sm text-ink/70">{shopPriceBlurb()}</p>
        </>
      )}
      <div className={`${hideIntro ? 'mt-8' : 'mt-6'} flex flex-wrap gap-2`}>
        <Link href={shopHref({ ...filters, after: undefined }, { category: undefined })} className={chipClass(!category)}>
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={shopHref({ ...filters, after: undefined }, { category: c.slug })}
            className={chipClass(category === c.slug)}
          >
            {c.name}
          </Link>
        ))}
      </div>
      <ShopFiltersBar filters={filters} sizes={sizes} colors={colors} />
      {!productsResult.ok ? (
        <CatalogError />
      ) : productsResult.data.items.length === 0 ? (
        <CatalogEmpty
          title={
            q
              ? `No results for “${q}”`
              : currentName
                ? `No ${currentName.toLowerCase()} in this filter`
                : size || color || inStock || occasion || audience
                  ? 'Nothing in this filter'
                  : collection
                    ? 'Nothing in this collection yet'
                    : 'Nothing in this edit yet'
          }
          body={
            q || size || color || inStock || occasion || audience
              ? 'Try another size, colour, occasion, audience, or spelling — or clear the filters.'
              : collection
                ? 'This collection has no published pieces right now.'
                : 'Pieces will appear here when they are published and in stock.'
          }
          href={
            q || size || color || inStock || occasion || audience
              ? shopHref({ collection, category: collection ? undefined : category })
              : collection
                ? '/shop'
                : category
                  ? shopHref({ category })
                  : undefined
          }
          cta={
            q || size || color || inStock || occasion || audience
              ? 'Clear filters'
              : collection
                ? 'Shop all'
                : undefined
          }
        />
      ) : (
        <ShopMoreGrid
          key={query}
          products={productsResult.data.items}
          nextCursor={productsResult.data.nextCursor}
          query={query}
        />
      )}
    </div>
  );
}
