import { BRAND, legalControllerLine } from '@hijabigift/config';
import { pageMeta } from '@/lib/page-meta';

export const metadata = pageMeta(
  'Privacy',
  `How ${BRAND.name} processes account, cart, and order data. Controller in Dublin. Payments via Stripe.`,
  undefined,
  { path: '/legal/privacy' },
);

export default function PrivacyPage() {
  return (
    <article className="max-w-2xl space-y-4">
      <h1 className="font-serif text-4xl">Privacy</h1>
      <p className="text-ink/70">
        Controller: {legalControllerLine()}. Contact: {BRAND.supportEmail}. We process account, cart, order, and
        delivery data to fulfil contracts (GDPR Art. 6(1)(b)). Staff access is limited to fulfilling and supporting
        orders.
      </p>
      <p className="text-ink/70">
        Payments are handled by Stripe. We do not store full card numbers. WhatsApp messages are processed to take
        orders. Email is sent through Resend when configured.
      </p>
      <p className="text-ink/70">
        Marketing email and WhatsApp require opt-in (Art. 6(1)(a)). You can withdraw consent at any time. If you start
        checkout and do not pay, we may send one reminder to finish that order. If you are signed in and opted in to
        email updates, we may send one reminder when pieces sit in your cart. Essential cookies (cart session, login)
        are required for the shop to work. Recently viewed pieces stay on this device in the browser and are not used
        for ads. Analytics and marketing tags stay off unless you accept optional cookies. If they are enabled, they
        may include Google Analytics, Meta Pixel, or TikTok Pixel.
      </p>
      <p className="text-ink/70">
        You can export or delete your account from <a href="/user/privacy">Account</a>. Deletion keeps order rows needed for
        tax and consumer-law records, with personal fields removed.
      </p>
      <p className="text-ink/70">We do not sell personal data. Hosting is in the EU / EEA or with processors under SCCs where required.</p>
    </article>
  );
}
