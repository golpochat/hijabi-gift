'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { addCartItem } from '@/lib/cart-store';
import { canShop } from '@/lib/rbac';
import { useSession } from '@/components/session-provider';
import { BRAND, priceTaxSuffix } from '@hijabigift/config';
import {
  catalogSizeLabel,
  formatEur,
  chartHint,
  selectedChartCopy,
  sizeGuideHref,
  uniqueColors,
  uniqueSizes,
} from '@hijabigift/utils';
import { saleCompareAt, variantPriceRange } from '@/lib/catalog';
import { ChoiceChip, fieldClass } from '@/components/dashboard-ui';
import { MeasureUnitToggle } from '@/components/measure-unit-toggle';
import { useMeasureUnit } from '@/lib/measure-unit';
import { API, apiErrorMessage } from '@/lib/api';
import { useSizeChart } from '@/lib/size-chart';

type Variant = {
  id: string;
  sku: string;
  size: string;
  color: string;
  priceCents: number;
  compareAtCents?: number | null;
  available: number;
  preorderLimit?: number;
};

export function ComingSoonBuy({
  slug,
  variants,
  categorySlug,
  audience = 'ADULT',
  releaseLabel,
  onColorChange,
  children,
}: {
  slug: string;
  variants: Variant[];
  categorySlug?: string;
  audience?: 'ADULT' | 'KIDS';
  releaseLabel?: string | null;
  onColorChange?: (color: string) => void;
  children?: React.ReactNode;
}) {
  const { me } = useSession();
  const { unit, setUnit } = useMeasureUnit();
  const chart = useSizeChart(categorySlug, audience);
  const open = variants.filter((row) => row.available > 0);
  const initial = open[0] ?? variants[0];
  const [size, setSize] = useState(initial?.size ?? '');
  const [color, setColor] = useState(initial?.color ?? '');
  const sizeCopy = selectedChartCopy(chart, size, unit);

  useEffect(() => {
    onColorChange?.(color);
  }, [color, onColorChange]);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const sizes = uniqueSizes(variants);
  const colorsForSize = uniqueColors(variants.filter((row) => row.size === size));
  const selected =
    variants.find((row) => row.size === size && row.color === color) ??
    variants.find((row) => row.size === size && row.available > 0) ??
    initial;
  const range = variantPriceRange(variants);
  const canPreorder = Boolean(selected && selected.available > 0);
  const anyPreorder = variants.some((row) => (row.preorderLimit ?? 0) > 0);
  const compareAt = selected ? saleCompareAt(selected.priceCents, selected.compareAtCents) : null;

  const sizeOptions = useMemo(
    () =>
      sizes.map((item) => ({
        value: item,
        available: variants.some((row) => row.size === item && row.available > 0),
      })),
    [sizes, variants],
  );

  function pickSize(next: string) {
    setSize(next);
    const nextColors = variants.filter((row) => row.size === next);
    const keep = nextColors.find((row) => row.color === color && row.available > 0);
    const fallback = nextColors.find((row) => row.available > 0) ?? nextColors[0];
    setColor(keep?.color ?? fallback?.color ?? '');
  }

  async function preorder() {
    if (!selected || !canPreorder) return;
    setBusy(true);
    setMsg('');
    try {
      await addCartItem(selected.id, 1);
      setMsg(
        `Reserved as a pre-order for ${BRAND.reservationMinutes} minutes. We will deliver or hold it for collection from the expected date.`,
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not reserve that pre-order.');
    } finally {
      setBusy(false);
    }
  }

  async function notify(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setMsg('');
    const res = await fetch(`${API}/catalog/products/${encodeURIComponent(slug)}/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, variantId: selected.id }),
    });
    const payload = await res.json().catch(() => null);
    setBusy(false);
    if (!res.ok) {
      setMsg(apiErrorMessage(payload, 'Could not save that email.'));
      return;
    }
    setMsg('You are on the queue for this size. That is not a hold. We will write if leftover stock is released.');
    setEmail('');
  }

  return (
    <>
      <p className="mt-4 text-xl">
        {compareAt ? <span className="mr-2 text-base text-ink/45 line-through">{formatEur(compareAt)}</span> : null}
        {formatEur(selected?.priceCents ?? range.min)}
        {range.mixed ? ` – ${formatEur(range.max)}` : ''}
        {priceTaxSuffix()}
      </p>
      {range.mixed ? <p className="mt-1 text-sm text-ink/55">Price depends on size.</p> : null}
      {children}
      <div className="mt-6 space-y-4">
        {sizeOptions.length > 1 ? (
          <fieldset>
            <legend className="text-sm">Size</legend>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Size">
              {sizeOptions.map((item) => (
                <ChoiceChip
                  key={item.value}
                  selected={size === item.value}
                  onClick={() => pickSize(item.value)}
                >
                  {catalogSizeLabel(item.value)}
                  {!item.available && anyPreorder ? ' · reserved' : ''}
                </ChoiceChip>
              ))}
            </div>
          </fieldset>
        ) : null}
        {colorsForSize.length ? (
          <fieldset>
            <legend className="text-sm">{sizeOptions.length > 1 ? 'Colour' : 'Colour / size'}</legend>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Colour">
              {colorsForSize.map((item) => {
                const row = variants.find((variant) => variant.size === size && variant.color === item);
                const available = (row?.available ?? 0) > 0;
                return (
                  <ChoiceChip
                    key={item}
                    selected={color === item}
                    onClick={() => setColor(item)}
                  >
                    {item}
                    {!available && anyPreorder ? ' · reserved' : ''}
                  </ChoiceChip>
                );
              })}
            </div>
          </fieldset>
        ) : null}
        {sizeCopy ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-ink/70">{sizeCopy}</p>
            <MeasureUnitToggle unit={unit} onChange={setUnit} />
          </div>
        ) : null}
        <p className="text-sm text-ink/70">
          {chartHint(chart, BRAND.returnDays)}{' '}
          <Link href={sizeGuideHref(categorySlug, audience)}>Full size guide</Link>
        </p>
        {anyPreorder ? (
          <div className="space-y-2 rounded-2xl border border-ink/10 bg-white p-4">
            <p className="text-sm text-ink/70">
              Pay now to reserve this size. It ships or is ready for collection
              {releaseLabel ? ` from ${releaseLabel.replace(/^Expected /, '')}` : ' on the release date'}. Notify-me only
              joins the queue and does not hold a piece.
            </p>
            <p className="text-sm text-ink/55">
              {canPreorder
                ? `${selected?.available ?? 0} pre-order ${selected?.available === 1 ? 'place' : 'places'} left`
                : 'This size is fully reserved. Join the queue below.'}
            </p>
            {me && !canShop(me) ? (
              <p className="text-sm text-ink/70">Only a customer account can pre-order. Sign out to shop as a guest.</p>
            ) : (
              <button
                type="button"
                onClick={() => void preorder()}
                disabled={busy || !canPreorder}
                className="rounded-full bg-primary px-6 py-3 text-cream disabled:opacity-50"
              >
                {busy ? 'Reserving…' : canPreorder ? 'Pre-order and reserve' : 'Fully reserved'}
              </button>
            )}
          </div>
        ) : null}
        <form onSubmit={(e) => void notify(e)} className="space-y-3">
          <p className="text-sm text-ink/70">
            Prefer to wait? Leave your email for this size. You stay in the queue, with no guarantee a piece will be left.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className={fieldClass}
            />
            <button
              type="submit"
              disabled={busy || !selected}
              className="shrink-0 whitespace-nowrap rounded-full border border-ink/15 bg-white px-6 py-3 text-ink disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Notify me'}
            </button>
          </div>
        </form>
        {msg ? <p className="text-sm text-ink/70">{msg}</p> : null}
      </div>
    </>
  );
}
