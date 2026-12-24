'use client';

import { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';

function AppOrderReturn() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const id = params.id;
  const token = search.get('token') ?? '';
  const appUrl = `hijabigift://order/${id}?token=${encodeURIComponent(token)}`;
  const webUrl = `/order/${id}?token=${encodeURIComponent(token)}`;

  useEffect(() => {
    if (!id || !token) return;
    window.location.href = appUrl;
  }, [appUrl, id, token]);

  return (
    <div className="max-w-lg">
      <h1 className="font-serif text-4xl">Return to the Hijabi Gift app</h1>
      <p className="mt-4 text-sm text-ink/70">
        Payment finished. Open the app to track this order, or continue on the website.
      </p>
      <p className="mt-6 flex flex-col gap-3 text-sm">
        <a className="underline" href={appUrl}>
          Open the app
        </a>
        <Link className="underline" href={webUrl}>
          Track this order on the website
        </Link>
      </p>
    </div>
  );
}

export default function AppOrderReturnPage() {
  return (
    <Suspense fallback={<p className="text-sm text-ink/70">Opening your order…</p>}>
      <AppOrderReturn />
    </Suspense>
  );
}
