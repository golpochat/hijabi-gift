'use client';

import { useEffect } from 'react';
import Link from 'next/link';

const appUrl = 'hijabigift://checkout?cancelled=1';

export default function AppCheckoutReturnPage() {
  useEffect(() => {
    window.location.href = appUrl;
  }, []);

  return (
    <div className="max-w-lg">
      <h1 className="font-serif text-4xl">Payment cancelled</h1>
      <p className="mt-4 text-sm text-ink/70">You can return to the Hijabi Gift app and try checkout again.</p>
      <p className="mt-6 flex flex-col gap-3 text-sm">
        <a className="underline" href={appUrl}>
          Open the app
        </a>
        <Link className="underline" href="/checkout">
          Continue on the website
        </Link>
      </p>
    </div>
  );
}
