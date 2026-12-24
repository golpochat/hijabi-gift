import Link from 'next/link';
import { ProductTile } from '@/components/product-tile';
import type { ProductCard } from '@/lib/api';

export function StorefrontLoading({ title }: { title?: string }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {title ? <h1 className="font-serif text-4xl">{title}</h1> : <div className="skeleton h-10 w-48" />}
      <div className={`${title ? 'mt-6' : 'mt-4'} grid gap-6 sm:grid-cols-2 lg:grid-cols-3`}>
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index}>
            <div className="skeleton aspect-[3/4]" />
            <div className="skeleton mt-3 h-4 w-3/4" />
            <div className="skeleton mt-2 h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CatalogError({
  title = 'The shop could not load',
  body = 'We could not reach the catalog. Check your connection and try again.',
}: {
  title?: string;
  body?: string;
}) {
  return (
    <div className="mt-8 rounded-2xl border border-ink/10 bg-white px-6 py-12 text-center">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mt-2 text-sm text-ink/70">{body}</p>
      <Link href="/shop" className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-cream no-underline">
        Retry shop
      </Link>
    </div>
  );
}

export function CatalogEmpty({
  title = 'Nothing in this edit yet',
  body = 'Pieces will appear here when they are published and in stock.',
  href,
  cta,
}: {
  title?: string;
  body?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="mt-8 rounded-2xl border border-ink/10 bg-white px-6 py-12 text-center">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink/70">{body}</p>
      {href && cta ? (
        <Link href={href} className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-cream no-underline">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

export function ProductGrid({ products }: { products: ProductCard[] }) {
  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <ProductTile key={product.id} product={product} />
      ))}
    </div>
  );
}
