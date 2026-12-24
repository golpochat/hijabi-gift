import { notFound } from 'next/navigation';
import { HERO_IMAGE_SIZES, StorefrontImage } from '@/components/storefront-image';
import { collectionHero, loadCatalog, type Collection } from '@/lib/catalog';
import { shopPriceBlurb } from '@hijabigift/config';
import { pageMeta } from '@/lib/page-meta';
import { ShareButton } from '@/components/share-button';
import { ShopView } from '@/app/shop/shop-view';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await loadCatalog<Collection[]>('/catalog/collections');
  const collection = result.ok ? result.data.find((row) => row.slug === slug) : undefined;
  if (result.ok && !collection) {
    return pageMeta('Collection not found', 'That collection is not in the Hijabi Gift house.', undefined, {
      index: false,
    });
  }
  const name = collection?.name ?? slug.replace(/-/g, ' ');
  return pageMeta(
    name,
    collection?.description || `The ${name} collection from Hijabi Gift, Dublin. ${shopPriceBlurb()}`,
    collectionHero(collection ?? { slug, name })?.src,
    { path: `/collections/${slug}` },
  );
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    category?: string;
    q?: string;
    size?: string;
    color?: string;
    inStock?: string;
    occasion?: string;
    audience?: string;
    sort?: string;
  }>;
}) {
  const { slug } = await params;
  const q = await searchParams;
  const collectionsResult = await loadCatalog<Collection[]>('/catalog/collections');

  if (collectionsResult.ok && !collectionsResult.data.some((row) => row.slug === slug)) {
    notFound();
  }

  const collection = collectionsResult.ok ? collectionsResult.data.find((row) => row.slug === slug) : undefined;
  const title = collection?.name ?? slug.replace(/-/g, ' ');
  const blurb = collection?.description || `The ${title} collection from Hijabi Gift, Dublin.`;
  const banner = collection ? collectionHero(collection) : null;

  return (
    <div>
      {banner ? (
        <section className="relative mb-10 overflow-hidden rounded-3xl">
          <div className="relative h-56 w-full md:h-72">
            <StorefrontImage src={banner.src} alt={banner.alt} sizes={HERO_IMAGE_SIZES} priority />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-primary/75 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-end p-6 md:p-8">
            <h1 className="font-serif text-4xl text-cream">{title}</h1>
            {blurb ? <p className="mt-2 max-w-lg text-sm text-cream/85">{blurb}</p> : null}
          </div>
          <div className="absolute right-4 top-4">
            <ShareButton title={title} path={`/collections/${slug}`} text={blurb} image={banner.src} />
          </div>
        </section>
      ) : (
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-serif text-4xl">{title}</h1>
            {blurb ? <p className="mt-2 max-w-lg text-sm text-ink/70">{blurb}</p> : null}
          </div>
          <ShareButton title={title} path={`/collections/${slug}`} text={blurb} />
        </div>
      )}
      <ShopView
        hideIntro
        collection={slug}
        category={q.category}
        q={q.q}
        size={q.size}
        color={q.color}
        inStock={q.inStock}
        occasion={q.occasion}
        audience={q.audience}
        sort={q.sort}
      />
    </div>
  );
}
