'use client';

import { useState } from 'react';
import { unwrapCatalogList } from '@hijabigift/utils';
import { ProductGrid } from '@/components/catalog-state';
import { API, type ProductCard } from '@/lib/api';

export function ShopMoreGrid({
  products,
  nextCursor,
  query,
}: {
  products: ProductCard[];
  nextCursor: string | null;
  query: string;
}) {
  const [items, setItems] = useState(products);
  const [cursor, setCursor] = useState(nextCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function loadMore() {
    if (!cursor || busy) return;
    setBusy(true);
    setError('');
    try {
      const qs = new URLSearchParams(query);
      qs.set('cursor', cursor);
      const res = await fetch(`${API}/catalog/products?${qs.toString()}`);
      if (!res.ok) throw new Error('Could not load more pieces');
      const page = unwrapCatalogList<ProductCard>(await res.json());
      setItems((current) => {
        const seen = new Set(current.map((row) => row.id));
        return [...current, ...page.items.filter((row) => !seen.has(row.id))];
      });
      setCursor(page.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more pieces');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ProductGrid products={items} />
      {cursor ? (
        <p className="mt-8">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={busy}
            className="inline-flex min-h-11 items-center rounded-full border border-ink/15 px-5 py-2.5 text-sm hover:border-accent disabled:opacity-50"
          >
            {busy ? 'Loading…' : 'More pieces'}
          </button>
        </p>
      ) : null}
      {error ? <p className="mt-3 text-sm text-ink/70">{error}</p> : null}
    </>
  );
}
