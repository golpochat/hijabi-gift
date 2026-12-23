'use client';

import { useState } from 'react';
import { AddToCart } from '@/components/add-to-cart';
import { ComingSoonBuy } from '@/components/coming-soon-buy';
import { ProductGallery } from '@/components/product-gallery';
import type { ProductStatus } from '@/components/product-status-badge';
import type { ProductCard } from '@/lib/api';

export function ProductPdpColumns({
  product,
  status,
  comingSoon,
  releaseLabel,
  header,
  footer,
}: {
  product: ProductCard;
  status: ProductStatus | null;
  comingSoon: boolean;
  releaseLabel: string | null;
  header: React.ReactNode;
  footer: React.ReactNode;
}) {
  const initial = product.variants.find((row) => row.available > 0) ?? product.variants[0];
  const [color, setColor] = useState(initial?.color ?? '');

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <ProductGallery images={product.images} videoUrl={product.videoUrl} status={status} color={color} />
      <div>
        {header}
        {comingSoon ? (
          <ComingSoonBuy
            slug={product.slug}
            variants={product.variants}
            categorySlug={product.categorySlug}
            audience={product.audience}
            releaseLabel={releaseLabel}
            onColorChange={setColor}
          >
            <p className="mt-4 text-ink/70">{product.description}</p>
          </ComingSoonBuy>
        ) : (
          <AddToCart
            variants={product.variants}
            categorySlug={product.categorySlug}
            audience={product.audience}
            onColorChange={setColor}
          >
            <p className="mt-4 text-ink/70">{product.description}</p>
          </AddToCart>
        )}
        {footer}
      </div>
    </div>
  );
}
