import Link from 'next/link';
import {
  BRAND,
  DEFAULT_COUNTY_RATE_CENTS,
  DEFAULT_FREE_SHIP_OVER_CENTS,
  RETURN_POSTAGE_NOTICE,
  whatsappChatUrl,
  whatsappDisplay,
} from '@hijabigift/config';
import { formatEur } from '@hijabigift/utils';
import { JsonLd } from '@/components/json-ld';
import { pageMeta } from '@/lib/page-meta';

export const metadata = pageMeta(
  'Delivery and FAQ',
  `Ireland delivery and Dublin collection for ${BRAND.name}. Rates, timing, returns, and how to reach the shop.`,
  undefined,
  { path: '/delivery' },
);

const faqs = [
  {
    q: 'Where do you deliver?',
    a: 'Ireland only at launch. Checkout asks for an Eircode and one of the 26 counties. We do not ship outside the Republic of Ireland yet.',
  },
  {
    q: 'How much is delivery?',
    a: `Checkout shows the rate for your county. The default Ireland rate is ${formatEur(DEFAULT_COUNTY_RATE_CENTS)}. Delivery is free when goods after discount meet ${formatEur(DEFAULT_FREE_SHIP_OVER_CENTS)}.`,
  },
  {
    q: 'How long does delivery take?',
    a: 'Ireland delivery typically takes 2–5 working days after we dispatch. You get a tracking link when the order is marked shipped.',
  },
  {
    q: 'Can I collect in Dublin?',
    a: 'Yes. Collection is by appointment. We email when the order is ready. Bring your order reference.',
  },
  {
    q: 'When are you open?',
    a: 'There is no walk-in shop counter on this site. Collection is by appointment. We reply to email and the contact form on Irish working days, typically within one business day.',
  },
  {
    q: 'How do I track an order?',
    a: 'Use the link in your order email, or Find my order with the reference and the email used at checkout.',
  },
  {
    q: 'What is your returns window?',
    a: `You have ${BRAND.returnDays} days from delivery or collection to withdraw. ${RETURN_POSTAGE_NOTICE}`,
  },
  {
    q: 'Do WhatsApp and the till use the same stock?',
    a: 'Yes. Web, WhatsApp, the till, and the app share one stock ledger, so a piece reserved online is not sold twice at the counter.',
  },
  {
    q: 'How long is my bag reserved?',
    a: `Adding a piece to the bag reserves that size for ${BRAND.reservationMinutes} minutes. If payment does not complete, the reservation is released.`,
  },
];

export default function DeliveryPage() {
  const chatUrl = whatsappChatUrl();
  const waDisplay = whatsappDisplay();

  return (
    <article className="max-w-2xl space-y-8">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: item.a },
          })),
        }}
      />
      <div className="space-y-4">
        <h1 className="font-serif text-4xl">Delivery and FAQ</h1>
        <p className="text-ink/70">
          Ireland delivery and Dublin collection by appointment. Collection hours are arranged when we confirm the
          order — we do not publish a walk-in timetable.
        </p>
      </div>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Delivery</h2>
        <p className="text-ink/70">
          We ship within the Republic of Ireland only. The default rate is {formatEur(DEFAULT_COUNTY_RATE_CENTS)};
          checkout shows the county rate and waives delivery from {formatEur(DEFAULT_FREE_SHIP_OVER_CENTS)} after
          discount. Typical transit is 2–5 working days after dispatch.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl">Dublin collection</h2>
        <p className="text-ink/70">
          Choose collection at checkout. We email when the order is ready, then you collect by appointment in{' '}
          {BRAND.city}. Collection orders have no outbound delivery charge.
        </p>
      </section>
      <section className="space-y-4">
        <h2 className="font-serif text-2xl">FAQ</h2>
        <div className="space-y-3">
          {faqs.map((item) => (
            <details key={item.q} className="rounded-2xl border border-ink/10 bg-white px-4 py-3">
              <summary className="cursor-pointer font-medium text-ink">{item.q}</summary>
              <p className="mt-2 text-sm text-ink/70">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
      <p className="text-sm text-ink/70">
        Still need help? Use the <Link href="/contact">contact form</Link> or email{' '}
        <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a>
        {chatUrl ? (
          <>
            , or message us on{' '}
            <a href={chatUrl} rel="noopener noreferrer">
              WhatsApp {waDisplay}
            </a>
          </>
        ) : null}
        . Track a parcel from <Link href="/order/find">Find my order</Link>.
      </p>
    </article>
  );
}
