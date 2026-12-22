'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useConsoleQuery } from '@/lib/console-query';
import { ConsoleSection, PageHeader } from '@/components/page-header';
import { Field, PrimaryButton, Select, Toggle, fieldClass } from '@/components/dashboard-ui';
import { BinCard, HangTag, type LabelSku } from '@/components/sku-labels';
import { absoluteUrl } from '@/lib/share';

type Level = {
  binCode?: string | null;
  variant: {
    sku: string;
    barcode?: string | null;
    size: string;
    color: string;
    product: { id: string; title: string; slug: string };
  };
  location: { code: string };
};

export function LabelsDesk({ backHref }: { backHref: string }) {
  const inventory = useConsoleQuery<Level[]>('/admin/inventory', 'Could not load labels');
  const [productId, setProductId] = useState('');
  const [sku, setSku] = useState('all');
  const [copies, setCopies] = useState('1');
  const [showQr, setShowQr] = useState(true);
  const [kind, setKind] = useState<'hang' | 'bin'>('hang');

  useEffect(() => {
    const fromQuery = new URLSearchParams(window.location.search).get('product') ?? '';
    if (fromQuery) setProductId(fromQuery);
  }, []);

  const products = useMemo(() => {
    const map = new Map<string, { id: string; title: string; slug: string; skus: Set<string> }>();
    for (const row of inventory.data ?? []) {
      const product = row.variant.product;
      const current = map.get(product.id);
      if (current) current.skus.add(row.variant.sku);
      else map.set(product.id, { id: product.id, title: product.title, slug: product.slug, skus: new Set([row.variant.sku]) });
    }
    return [...map.values()]
      .map((row) => ({ id: row.id, title: row.title, slug: row.slug, count: row.skus.size }))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [inventory.data]);

  const product = useMemo(() => {
    if (productId) return products.find((row) => row.id === productId) ?? products[0] ?? null;
    return products[0] ?? null;
  }, [products, productId]);

  const variants = useMemo(() => {
    const seen = new Set<string>();
    const items: LabelSku[] = [];
    for (const row of inventory.data ?? []) {
      if (!product || row.variant.product.id !== product.id) continue;
      if (seen.has(row.variant.sku)) {
        if (row.location.code === 'warehouse' && row.binCode) {
          const hit = items.find((item) => item.sku === row.variant.sku);
          if (hit) hit.binCode = row.binCode;
        }
        continue;
      }
      seen.add(row.variant.sku);
      items.push({
        sku: row.variant.sku,
        barcode: row.variant.barcode,
        size: row.variant.size,
        color: row.variant.color,
        title: row.variant.product.title,
        slug: row.variant.product.slug,
        binCode: row.location.code === 'warehouse' ? row.binCode ?? null : null,
      });
    }
    return items;
  }, [inventory.data, product]);

  const copyCount = Math.min(99, Math.max(1, Number.parseInt(copies, 10) || 1));
  const selected = sku === 'all' ? variants : variants.filter((item) => item.sku === sku);
  const items = selected.flatMap((item) => Array.from({ length: copyCount }, () => item));

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title="Labels"
          description="Print the scan code on hang tags and bin cards. Copies print the same SKU more than once. The optional QR opens the product page."
          actions={
            <PrimaryButton type="button" onClick={() => window.print()}>
              Print
            </PrimaryButton>
          }
        />
        <ConsoleSection loading={inventory.loading} error={inventory.error} onRetry={inventory.reload}>
          <div className="mb-6 flex flex-wrap items-end gap-3">
            <label className="min-w-[16rem] flex-1 text-sm">
              <span className="mb-1.5 block text-xs uppercase tracking-wider text-ink/55">Product</span>
              <Select
                value={product?.id ?? ''}
                onChange={(value) => {
                  setProductId(value);
                  setSku('all');
                }}
                placeholder="Select a product"
                options={products.map((row) => ({
                  value: row.id,
                  label: `${row.title} (${row.count} SKU${row.count === 1 ? '' : 's'})`,
                }))}
              />
            </label>
            <label className="min-w-[12rem] text-sm">
              <span className="mb-1.5 block text-xs uppercase tracking-wider text-ink/55">SKU</span>
              <Select
                value={sku}
                onChange={setSku}
                options={[
                  { value: 'all', label: 'All SKUs' },
                  ...variants.map((item) => ({
                    value: item.sku,
                    label: `${item.size} · ${item.color}`,
                  })),
                ]}
              />
            </label>
            <Field label="Copies">
              <input
                className={fieldClass}
                type="number"
                min={1}
                max={99}
                value={copies}
                onChange={(event) => setCopies(event.target.value)}
                aria-label="Copies of each label"
              />
            </Field>
            <Select
              value={kind}
              onChange={(value) => setKind(value as 'hang' | 'bin')}
              options={[
                { value: 'hang', label: 'Hang tags' },
                { value: 'bin', label: 'Bin cards' },
              ]}
            />
            {kind === 'hang' ? <Toggle checked={showQr} onChange={setShowQr} label="Product QR" /> : null}
            <Link href={backHref} className="text-sm">
              Back
            </Link>
          </div>
        </ConsoleSection>
      </div>
      {product && items.length ? (
        <div className="flex flex-wrap gap-4">
          {items.map((item, index) =>
            kind === 'hang' ? (
              <HangTag
                key={`${item.sku}-${index}`}
                item={item}
                productUrl={absoluteUrl(`/product/${item.slug}`)}
                showQr={showQr}
              />
            ) : (
              <BinCard key={`${item.sku}-${index}`} item={item} />
            ),
          )}
        </div>
      ) : !inventory.loading ? (
        <p className="text-sm text-ink/55 print:hidden">Add stock for this product before printing labels.</p>
      ) : null}
    </div>
  );
}
