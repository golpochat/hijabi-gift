'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CATALOG_OCCASIONS, catalogSizeLabel } from '@hijabigift/utils';
import { Select } from '@/components/select';
import { SHOP_SORTS, shopHref, type ShopFilters } from '@/lib/shop';

const OCCASION_LABEL: Record<(typeof CATALOG_OCCASIONS)[number], string> = {
  daily: 'Daily',
  eid: 'Eid',
  prayer: 'Prayer',
  winter: 'Winter',
};

function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center rounded-full border px-4 py-2.5 text-sm no-underline ${
    active ? 'border-accent bg-accent/15' : 'border-ink/15 hover:border-accent'
  }`;
}

const selectClass =
  'min-h-11 min-w-[9.5rem] rounded-full border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-accent';

export function ShopFiltersBar({
  filters,
  sizes,
  colors,
}: {
  filters: ShopFilters;
  sizes: string[];
  colors: string[];
}) {
  const router = useRouter();
  const inStock = filters.inStock === '1' || filters.inStock === 'true';
  const sort = filters.sort && filters.sort !== 'title' ? filters.sort : '';
  const active = Boolean(filters.q || filters.size || filters.color || inStock || filters.occasion || filters.audience || sort);

  function go(patch: Partial<ShopFilters>) {
    router.push(shopHref({ ...filters, after: undefined }, patch));
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        {sizes.length > 1 || filters.size ? (
          <Select
            value={filters.size ?? ''}
            onChange={(value) => go({ size: value || undefined })}
            placeholder="All sizes"
            className={selectClass}
            options={[
              { value: '', label: 'All sizes' },
              ...sizes.map((item) => ({ value: item, label: catalogSizeLabel(item) })),
            ]}
          />
        ) : null}
        {colors.length > 1 || filters.color ? (
          <Select
            value={filters.color ?? ''}
            onChange={(value) => go({ color: value || undefined })}
            placeholder="All colours"
            className={selectClass}
            options={[
              { value: '', label: 'All colours' },
              ...colors.map((item) => ({ value: item, label: item })),
            ]}
          />
        ) : null}
        <Select
          value={filters.occasion ?? ''}
          onChange={(value) => go({ occasion: value || undefined })}
          placeholder="All occasions"
          className={selectClass}
          options={[
            { value: '', label: 'All occasions' },
            ...CATALOG_OCCASIONS.map((item) => ({ value: item, label: OCCASION_LABEL[item] })),
          ]}
        />
        <Select
          value={filters.audience ?? ''}
          onChange={(value) => go({ audience: value || undefined })}
          placeholder="All audiences"
          className={selectClass}
          options={[
            { value: '', label: 'All audiences' },
            { value: 'ADULT', label: 'Adult' },
            { value: 'KIDS', label: 'Kids' },
          ]}
        />
        <Select
          value={sort}
          onChange={(value) => go({ sort: value || undefined })}
          placeholder="Name A–Z"
          className={selectClass}
          options={SHOP_SORTS.map((item) => ({ value: item.value === 'title' ? '' : item.value, label: item.label }))}
        />
        <Link
          href={shopHref({ ...filters, after: undefined }, { inStock: inStock ? undefined : '1' })}
          className={chipClass(inStock)}
        >
          In stock only
        </Link>
      </div>
      {active ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {filters.q ? (
            <Link href={shopHref({ ...filters, after: undefined }, { q: undefined })} className={chipClass(true)}>
              Search: {filters.q} ×
            </Link>
          ) : null}
          {filters.size ? (
            <Link href={shopHref({ ...filters, after: undefined }, { size: undefined })} className={chipClass(true)}>
              {catalogSizeLabel(filters.size)} ×
            </Link>
          ) : null}
          {filters.color ? (
            <Link href={shopHref({ ...filters, after: undefined }, { color: undefined })} className={chipClass(true)}>
              {filters.color} ×
            </Link>
          ) : null}
          {inStock ? (
            <Link href={shopHref({ ...filters, after: undefined }, { inStock: undefined })} className={chipClass(true)}>
              In stock ×
            </Link>
          ) : null}
          {filters.occasion ? (
            <Link href={shopHref({ ...filters, after: undefined }, { occasion: undefined })} className={chipClass(true)}>
              {OCCASION_LABEL[filters.occasion as keyof typeof OCCASION_LABEL] ?? filters.occasion} ×
            </Link>
          ) : null}
          {filters.audience ? (
            <Link href={shopHref({ ...filters, after: undefined }, { audience: undefined })} className={chipClass(true)}>
              {filters.audience === 'KIDS' ? 'Kids' : 'Adult'} ×
            </Link>
          ) : null}
          {sort ? (
            <Link href={shopHref({ ...filters, after: undefined }, { sort: undefined })} className={chipClass(true)}>
              {SHOP_SORTS.find((item) => item.value === sort)?.label ?? sort} ×
            </Link>
          ) : null}
          <Link href={shopHref({ collection: filters.collection, category: filters.collection ? undefined : filters.category })} className="text-sm text-ink/70">
            Clear filters
          </Link>
        </div>
      ) : null}
    </div>
  );
}
