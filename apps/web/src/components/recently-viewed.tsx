'use client';

import { useEffect, useState } from 'react';
import { ProductGrid } from '@/components/catalog-state';
import { API, type ProductCard } from '@/lib/api';
import { readRecentlyViewed, recordRecentlyViewed } from '@/lib/recently-viewed';

export function RecentlyViewedRecorder({ slug }: { slug: string }) {
  useEffect(() => {
    recordRecentlyViewed(slug);
  }, [slug]);
  return null;
}

export function RecentlyViewedRail({ excludeSlug }: { excludeSlug?: string }) {
  const [products, setProducts] = useState<ProductCard[]>([]);

  useEffect(() => {
    let cancelled = false;
    const slugs = readRecentlyViewed().filter((slug) => slug !== excludeSlug);
    if (!slugs.length) {
      setProducts([]);
      return;
    }
    void Promise.all(
      slugs.map(async (slug) => {
        try {
          const res = await fetch(`${API}/catalog/products/${encodeURIComponent(slug)}`);
          if (!res.ok) return null;
          return (await res.json()) as ProductCard;
        } catch {
          return null;
        }
      }),
    ).then((rows) => {
      if (!cancelled) setProducts(rows.filter((row): row is ProductCard => Boolean(row)));
    });
    return () => {
      cancelled = true;
    };
  }, [excludeSlug]);

  if (!products.length) return null;
  return (
    <section className="mt-12">
      <h2 className="font-serif text-3xl">Recently viewed</h2>
      <ProductGrid products={products} />
    </section>
  );
}
