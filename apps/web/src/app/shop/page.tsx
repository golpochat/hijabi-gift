import { shopPriceBlurb } from '@hijabigift/config';
import { pageMeta } from '@/lib/page-meta';
import { ShopView } from './shop-view';

export const metadata = pageMeta(
  'Shop',
  `Shop hijabs, abayas, jilbabs, and prayer sets from Hijabi Gift, Dublin. ${shopPriceBlurb()}`,
  undefined,
  { path: '/shop' },
);

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    after?: string;
    size?: string;
    color?: string;
    inStock?: string;
    occasion?: string;
    audience?: string;
    sort?: string;
  }>;
}) {
  const q = await searchParams;
  return (
    <ShopView
      category={q.category}
      q={q.q}
      after={q.after}
      size={q.size}
      color={q.color}
      inStock={q.inStock}
      occasion={q.occasion}
      audience={q.audience}
      sort={q.sort}
    />
  );
}
