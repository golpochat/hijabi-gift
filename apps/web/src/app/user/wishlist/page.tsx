'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { availableStock, catalogSizeLabel, uniqueColors, uniqueSizes } from '@hijabigift/utils';
import { API, apiErrorMessage } from '@/lib/api';
import { addCartItem } from '@/lib/cart-store';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { ChoiceChip, DataTable, IconButton, JobCard, PrimaryButton, RowActions, Td } from '@/components/dashboard-ui';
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
            <PrimaryButton type="button" disabled={busy || !selected} onClick={() => void confirmAdd()}>
              {busy ? 'Adding…' : 'Add to bag'}
            </PrimaryButton>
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
      <ConsoleSection
        loading={loading}
        error={error}
        onRetry={reload}
        empty={items.length === 0}
        emptyTitle="Nothing saved"
        emptyBody="Tap the heart on a product to keep it here."
      >
        <DataTable
          headers={['Piece', 'Stock', 'Action']}
          cards={items.map((item) => {
            const image = item.product.images[0];
            const comingSoon = Boolean(item.product.comingSoon);
            const inStock = !comingSoon && inStockVariants(item).length > 0;
            const stockLabel = comingSoon ? 'Coming soon' : inStock ? 'In Dublin' : 'Sold out';
            return (
              <JobCard
                key={item.productId}
                href={`/product/${item.product.slug}`}
                title={item.product.title}
                meta={stockLabel}
                actions={<WishActions item={item} inStock={inStock} comingSoon={comingSoon} onAdd={startAdd} onRemove={remove} onFail={reload} />}
              >
                {image ? (
                  <div className="relative mt-3 h-24 w-20 overflow-hidden rounded-lg bg-ink/5">
                    <StorefrontImage src={image.url} alt={image.alt || item.product.title} sizes="80px" />
                  </div>
                ) : null}
              </JobCard>
            );
          })}
        >
          {items.map((item) => {
            const image = item.product.images[0];
            const comingSoon = Boolean(item.product.comingSoon);
            const inStock = !comingSoon && inStockVariants(item).length > 0;
            const stockLabel = comingSoon ? 'Coming soon' : inStock ? 'In Dublin' : 'Sold out';
            return (
              <tr key={item.productId} className="hover:bg-ink/5">
                <Td>
                  <Link href={`/product/${item.product.slug}`} className="flex items-center gap-3 no-underline">
                    <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-ink/5">
                      {image ? <StorefrontImage src={image.url} alt={image.alt || item.product.title} sizes="44px" /> : null}
                    </span>
                    <span className="font-medium">{item.product.title}</span>
                  </Link>
                </Td>
                <Td muted>{stockLabel}</Td>
                <Td nowrap>
                  <WishActions item={item} inStock={inStock} comingSoon={comingSoon} onAdd={startAdd} onRemove={remove} onFail={reload} />
                </Td>
              </tr>
            );
          })}
        </DataTable>
      </ConsoleSection>
    </div>
  );
}

function WishActions({
  item,
  inStock,
  comingSoon,
  onAdd,
  onRemove,
  onFail,
}: {
  item: Wish;
  inStock: boolean;
  comingSoon: boolean;
  onAdd: (item: Wish) => void;
  onRemove: (productId: string) => Promise<void>;
  onFail: () => void;
}) {
  return (
    <RowActions>
      <IconButton
        label={comingSoon ? 'Coming soon' : inStock ? 'Choose size and colour' : 'Sold out'}
        icon="cart"
        disabled={!inStock}
        onClick={() => onAdd(item)}
      />
      <IconButton
        label="Remove from wishlist"
        icon="trash"
        tone="danger"
        onClick={() => void onRemove(item.productId).catch(onFail)}
      />
    </RowActions>
  );
}
