import { legalControllerLine } from '@hijabigift/config';
import { pageMeta } from '@/lib/page-meta';

export const metadata = pageMeta(
  'Cookies',
  'How Hijabi Gift uses essential cookies for cart and login, and optional analytics cookies if you accept them.',
  undefined,
  { path: '/legal/cookies' },
);

export default function CookiesPage() {
  return (
    <article className="max-w-2xl space-y-4">
      <h1 className="font-serif text-4xl">Cookies</h1>
      <p className="text-ink/70">
        Essential cookies keep your cart (`mf_session`, `mf_cart`) and signed-in session (`mf_access`, `mf_refresh`).
        They are required to shop. We set them as HttpOnly where they hold tokens. Recently viewed pieces are stored
        on this device as `mf_recent` so the shop can show them again. That list is not used for ads.
      </p>
      <p className="text-ink/70">
        On the banner you can Accept optional cookies, keep Essential only, or Reject optional cookies. Analytics and
        marketing tags stay off unless you accept them. If those tags are switched on, they may include Google Analytics,
        Meta Pixel, or TikTok Pixel. Rejecting non-essential cookies does not stop checkout. When this policy version
        changes, the banner is shown again.
      </p>
      <p className="text-ink/70">
        See <a href="/legal/privacy">Privacy</a> for what we store on the server.
      </p>
      <p className="text-xs text-ink/55">Controller: {legalControllerLine()}.</p>
    </article>
  );
}
