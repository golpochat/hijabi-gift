'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { availableStock, catalogSizeLabel, uniqueColors, uniqueSizes } from '@hijabigift/utils';
import { API, apiErrorMessage } from '@/lib/api';
import { addCartItem } from '@/lib/cart-store';
import { useConsoleQuery } from '@/lib/console-query';
import { PageHeader } from '@/components/page-header';
import { ChoiceChip } from '@/components/dashboard-ui';
import { StorefrontImage } from '@/components/storefront-image';

type WishVariant = {
  id: string;
  size: string;
  color: string;
  inventory: { onHand: number; reserved: number }[];
};

type Wish = {
  productId: string;
  product: {
    title: string;
    slug: string;
    images: { url: string; alt: string }[];
    comingSoon?: boolean;
    variants: WishVariant[];
  };
};

function variantFree(variant: WishVariant) {
  return variant.inventory.reduce((sum, row) => sum + availableStock(row.onHand, row.reserved), 0);
}

function inStockVariants(item: Wish) {
  return item.product.variants.filter((variant) => variantFree(variant) > 0);
}

export default function UserWishlist() {
  const { data, error, loading, reload, setData } = useConsoleQuery<Wish[]>(
    '/account/wishlist',
    'Could not load your wishlist',
  );
  const items = data ?? [];
  const [picking, setPicking] = useState<Wish | null>(null);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [pickError, setPickError] = useState('');
  const [busy, setBusy] = useState(false);

  const stocked = picking ? inStockVariants(picking) : [];
  const sizes = uniqueSizes(stocked);
  const colorsForSize = uniqueColors(stocked.filter((row) => row.size === size));
  const selected = useMemo(
    () => stocked.find((row) => row.size === size && row.color === color) ?? null,
    [stocked, size, color],
  );

  async function remove(productId: string) {
    const res = await fetch(`${API}/account/wishlist/${productId}`, { method: 'DELETE', credentials: 'include' });
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      throw new Error(apiErrorMessage(payload, 'Could not remove this piece'));
    }
    setData(items.filter((item) => item.productId !== productId));
    if (picking?.productId === productId) setPicking(null);
  }

  function startAdd(item: Wish) {
    if (item.product.comingSoon) return;
    const stockedRows = inStockVariants(item);
    if (!stockedRows.length) return;
    if (stockedRows.length === 1) {
      void addCartItem(stockedRows[0].id, 1).catch(reload);
      return;
    }
    const first = stockedRows[0];
    setPicking(item);
    setSize(first.size);
    setColor(first.color);
    setPickError('');
  }

  function pickSize(next: string) {
    setSize(next);
    const nextColors = stocked.filter((row) => row.size === next);
    const keep = nextColors.find((row) => row.color === color);
    setColor(keep?.color ?? nextColors[0]?.color ?? '');
  }

  async function confirmAdd() {
    if (!selected) return;
    setBusy(true);
    setPickError('');
    try {
      await addCartItem(selected.id, 1);
      setPicking(null);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : 'Could not add that piece.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Wishlist" description="Pieces you saved while browsing." />
      {picking ? (
        <div className="mb-6 rounded-2xl border border-ink/10 bg-white p-5">
          <p className="font-medium">{picking.product.title}</p>
          <p className="mt-1 text-sm text-ink/70">Choose a size and colour before adding this piece to your bag.</p>
          {sizes.length > 1 ? (
            <fieldset className="mt-4">
              <legend className="text-sm">Size</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {sizes.map((item) => (
                  <ChoiceChip key={item} selected={size === item} onClick={() => pickSize(item)}>
                    {catalogSizeLabel(item)}
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
          ) : null}
          {colorsForSize.length ? (
            <fieldset className="mt-4">
              <legend className="text-sm">Colour</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {colorsForSize.map((item) => (
                  <ChoiceChip key={item} selected={color === item} onClick={() => setColor(item)}>
                    {item}
                  </ChoiceChip>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || !selected}
              onClick={() => void confirmAdd()}
              className="min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm text-cream disabled:opacity-50"
            >
              {busy ? 'Adding…' : 'Add to bag'}
            </button>
            <button type="button" className="min-h-11 text-sm text-ink/70" onClick={() => setPicking(null)}>
              Cancel
            </button>
            <Link href={`/product/${picking.product.slug}`} className="text-sm">
              View piece
            </Link>
          </div>
          {pickError ? <p className="mt-3 text-sm text-ink/70">{pickError}</p> : null}
        </div>
      ) : null}
      {loading ? (
        <div aria-busy="true" aria-label="Loading wishlist" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index}>
              <div className="skeleton aspect-[3/4]" />
              <div className="skeleton mt-3 h-4 w-3/4" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
          <p className="text-sm text-red-800" role="alert">
            {error}
          </p>
          <button type="button" className="mt-3 min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm text-cream" onClick={() => void reload()}>
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-ink/10 bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl">Nothing saved</p>
          <p className="mt-2 text-sm text-ink/70">Tap the heart on a product to keep it here.</p>
          <Link href="/shop" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 py-3 text-cream no-underline">
            Shop the edit
          </Link>
        </div>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const image = item.product.images[0];
            const comingSoon = Boolean(item.product.comingSoon);
            const inStock = !comingSoon && inStockVariants(item).length > 0;
            const stockLabel = comingSoon ? 'Coming soon' : inStock ? 'In Dublin' : 'Sold out';
            return (
              <li key={item.productId} className="rounded-2xl border border-ink/10 bg-white p-4">
                <Link href={`/product/${item.product.slug}`} className="block no-underline">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-ink/5">
                    {image ? <StorefrontImage src={image.url} alt={image.alt || item.product.title} sizes="(min-width: 1024px) 30vw, 50vw" /> : null}
                  </div>
                  <p className="mt-3 font-medium">{item.product.title}</p>
                  <p className="mt-1 text-sm text-ink/70">{stockLabel}</p>
                </Link>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!inStock}
                    onClick={() => startAdd(item)}
                    className="min-h-11 rounded-full bg-primary px-4 py-2.5 text-sm text-cream disabled:opacity-50"
                  >
                    {comingSoon ? 'Coming soon' : inStock ? 'Add to bag' : 'Sold out'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(item.productId).catch(() => void reload())}
                    className="min-h-11 rounded-full border border-ink/15 px-4 py-2.5 text-sm"
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
