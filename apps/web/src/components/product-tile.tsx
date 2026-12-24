import Link from 'next/link';
import type { ProductCard } from '@/lib/api';
import { catalogCompareAtLabel, catalogPriceLabel } from '@/lib/catalog';
import { priceTaxSuffix } from '@hijabigift/config';
import { StorefrontImage, TILE_IMAGE_SIZES } from '@/components/storefront-image';
import { WishlistButton } from '@/components/wishlist-button';
import { ProductStatusBadge } from '@/components/product-status-badge';

export function ProductTile({ product }: { product: ProductCard }) {
  const image = product.images[0];
  const comingSoon = Boolean(product.comingSoon);
  const soldOut = !comingSoon && !product.variants.some((row) => row.available > 0);
  const status = comingSoon ? 'coming-soon' : soldOut ? 'sold-out' : null;
  const compareAt = !comingSoon && !soldOut ? catalogCompareAtLabel(product.variants) : null;
  return (
    <article className="relative">
      <Link href={`/product/${product.slug}`} className="no-underline">
        <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-ink/5">
          {image ? <StorefrontImage src={image.url} alt={image.alt} sizes={TILE_IMAGE_SIZES} /> : null}
          {status ? <ProductStatusBadge status={status} /> : null}
        </div>
        <p className="mt-3 font-medium">{product.title}</p>
        <p className="text-sm text-ink/70">
          {comingSoon ? (
            'Coming soon'
          ) : soldOut ? (
            'Sold out'
          ) : (
            <>
              {compareAt ? <span className="mr-2 text-ink/45 line-through">{compareAt}</span> : null}
              {`${catalogPriceLabel(product.variants)}${priceTaxSuffix()}`}
            </>
          )}
        </p>
      </Link>
      <div className="absolute right-3 top-3">
        <WishlistButton productId={product.id} />
      </div>
    </article>
  );
}
