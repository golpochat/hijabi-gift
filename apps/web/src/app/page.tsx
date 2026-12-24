import Image from 'next/image';
import Link from 'next/link';
import { CatalogEmpty, CatalogError, ProductGrid } from '@/components/catalog-state';
import { RecentlyViewedRail } from '@/components/recently-viewed';
import { featuredCollection, featuredProducts, loadCatalog, loadCatalogPage, type Collection } from '@/lib/catalog';
import { BRAND, isVatRegistered, shopPriceBlurb } from '@hijabigift/config';
import { JsonLd } from '@/components/json-ld';
import { absoluteUrl } from '@/lib/share';

export const metadata = {
  title: { absolute: `${BRAND.name} — modest wear, Dublin` },
  description:
    `Premium modest wear from Dublin. Hijabs, abayas, jilbabs, and prayer sets. ${shopPriceBlurb()}`,
  alternates: { canonical: absoluteUrl('/') },
  robots: { index: true, follow: true },
};

const FEATURED_SLUGS = [
  'luxury-silk-abaya',
  'everyday-chiffon-hijab',
  'french-jilbab',
  'summer-linen-dress',
  'prayer-set',
  'premium-crepe-abaya',
];

export default async function HomePage() {
  const [result, collectionsResult] = await Promise.all([
    loadCatalogPage('/catalog/products'),
    loadCatalog<Collection[]>('/catalog/collections'),
  ]);
  const featured = result.ok ? featuredProducts(result.data.items, FEATURED_SLUGS) : [];
  const collections = collectionsResult.ok ? collectionsResult.data : [];
  const seasonal = featuredCollection(collections);

  const site = absoluteUrl('/');
  return (
    <div>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'ClothingStore',
            name: BRAND.name,
            url: site,
            image: absoluteUrl('/brand/og.jpg'),
            email: BRAND.supportEmail,
            address: {
              '@type': 'PostalAddress',
              addressLocality: BRAND.city,
              addressCountry: 'IE',
            },
            areaServed: 'IE',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: BRAND.name,
            url: site,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${absoluteUrl('/shop')}?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ]}
      />
      <section className="relative overflow-hidden rounded-3xl bg-ink">
        <Image
          src="/brand/hero-home.jpg"
          alt="Modest wear in a Dublin studio"
          fill
          priority
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="object-cover object-center"
        />
        <div className="relative min-h-[22rem] bg-gradient-to-r from-ink/80 via-ink/50 to-ink/10 px-6 py-12 md:min-h-[28rem] md:px-10 md:py-16">
          <p className="text-sm uppercase tracking-[0.2em] text-cream/90">Dublin · modest wear</p>
          <h1 className="mt-3 max-w-xl font-serif text-4xl leading-tight text-cream md:text-5xl">Quiet luxury, made to wear.</h1>
          <p className="mt-4 max-w-xl text-cream/90">
            Hijabs, abayas, jilbabs, and prayer sets. Photographed for drape, priced in euro
            {isVatRegistered() ? ' with VAT included' : ''}.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop" className="rounded-full bg-cream px-6 py-3 text-ink no-underline">
              Shop the edit
            </Link>
            {seasonal ? (
              <Link
                href={`/collections/${seasonal.slug}`}
                className="rounded-full border border-cream/50 px-6 py-3 text-cream no-underline"
              >
                {seasonal.name} collection
              </Link>
            ) : null}
          </div>
        </div>
      </section>
      {collections.length ? (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-serif text-3xl">Collections</h2>
            <Link href="/collections" className="text-sm text-ink/70 no-underline hover:text-accent">
              All collections
            </Link>
          </div>
          <ul className="mt-4 flex flex-wrap gap-2">
            {collections.map((collection) => (
              <li key={collection.slug}>
                <Link
                  href={`/collections/${collection.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-ink/15 px-4 py-2.5 text-sm no-underline hover:border-accent"
                >
                  {collection.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <h2 className="mt-12 font-serif text-3xl">In stock now</h2>
      {!result.ok ? (
        <CatalogError title="The edit could not load" body="We could not load featured pieces. Open the shop to try again." />
      ) : featured.length === 0 ? (
        <CatalogEmpty
          title="Nothing in this edit yet"
          body="Pieces will appear here when they are published and in stock."
          href="/shop"
          cta="Shop all"
        />
      ) : (
        <ProductGrid products={featured} />
      )}
      <RecentlyViewedRail />
    </div>
  );
}
