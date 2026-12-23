import { BRAND, PALETTE, RETURN_POSTAGE_NOTICE, legalDisplayName, pricesIncludeVatCopy, totalIncLabel, vatNumberDisplay } from '@hijabigift/config';
import { formatEur } from '@hijabigift/utils';
import {
  addressLine,
  discountLabel,
  fulfilmentLabel,
  shippingAmount,
  shippingLabel,
  trackUrl,
  type ReceiptOrder,
} from './receipt';

function esc(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shopOrigin() {
  return (process.env.WEB_ORIGIN ?? 'https://hijabigift.com').replace(/\/$/, '');
}

function emailButton(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0;">
    <tr>
      <td bgcolor="${PALETTE.primary}" style="border-radius:999px;background:${PALETTE.primary};">
        <a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1;color:#ffffff;text-decoration:none;font-weight:600;">${esc(label)}</a>
      </td>
    </tr>
  </table>`;
}

function emailChrome(options: {
  title: string;
  preheader: string;
  inner: string;
  inlineLogo?: boolean;
}) {
  const origin = shopOrigin();
  const support = BRAND.supportEmail;
  return `<!DOCTYPE html>
<html lang="en-IE">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(options.title)}</title>
</head>
<body style="margin:0;padding:0;background:${PALETTE.cream};font-family:Georgia,'Times New Roman',serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(options.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PALETTE.cream};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <tr>
            <td style="padding:4px 8px 22px;">
              ${
                options.inlineLogo
                  ? `<img src="cid:brand-mark" width="36" height="36" alt="" style="vertical-align:middle;border:0;" />`
                  : ''
              }
              <span style="display:inline-block;${options.inlineLogo ? 'margin-left:10px;' : ''}font-family:Arial,Helvetica,sans-serif;font-size:16px;letter-spacing:0.02em;color:${PALETTE.ink};vertical-align:middle;font-weight:600;">${esc(BRAND.name)}</span>
              <div style="margin-top:6px;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.muted};">Dublin · modest wear</div>
            </td>
          </tr>
          ${options.inner}
          <tr>
            <td style="padding:22px 8px 8px;border-top:1px solid ${PALETTE.line};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:${PALETTE.muted};">
              ${esc(legalDisplayName())} · ${esc(BRAND.city)}, ${esc(BRAND.country)}<br/>
              <a href="mailto:${esc(support)}" style="color:${PALETTE.primary};text-decoration:none;">${esc(support)}</a>
              · <a href="${esc(origin)}" style="color:${PALETTE.primary};text-decoration:none;">hijabigift.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function noticeEmailHtml(input: {
  kicker: string;
  heading: string;
  body: string;
  href?: string;
  cta?: string;
  inlineLogo?: boolean;
}) {
  const action =
    input.href && input.cta
      ? `${emailButton(input.href, input.cta)}
        <p style="margin:18px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:${PALETTE.muted};word-break:break-all;">If the button does not open, use this link:<br/><a href="${esc(input.href)}" style="color:${PALETTE.primary};">${esc(input.href)}</a></p>`
      : '';
  return emailChrome({
    title: input.heading,
    preheader: input.body,
    inlineLogo: input.inlineLogo ?? true,
    inner: `<tr>
      <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:32px 28px;">
        <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.primary};">${esc(input.kicker)}</p>
        <h1 style="margin:10px 0 0;font-size:32px;line-height:1.15;font-weight:500;color:${PALETTE.ink};">${esc(input.heading)}</h1>
        <p style="margin:16px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${PALETTE.soft};">${esc(input.body)}</p>
        ${action}
      </td>
    </tr>`,
  });
}

export function contactEnquiryHtml(input: { name: string; email: string; phone?: string; message: string }) {
  const phone = input.phone
    ? `<p style="margin:10px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:${PALETTE.soft};">Phone: ${esc(input.phone)}</p>`
    : '';
  return emailChrome({
    title: `Contact · ${input.name}`,
    preheader: `Storefront message from ${input.name}`,
    inlineLogo: true,
    inner: `<tr>
      <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:32px 28px;">
        <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.primary};">Storefront message</p>
        <h1 style="margin:10px 0 0;font-size:28px;line-height:1.15;font-weight:500;color:${PALETTE.ink};">${esc(input.name)}</h1>
        <p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:${PALETTE.soft};">${esc(input.email)}</p>
        ${phone}
        <p style="margin:18px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${PALETTE.ink};">${esc(input.message).replace(/\n/g, '<br/>')}</p>
      </td>
    </tr>`,
  });
}

export function orderPaidText(order: ReceiptOrder) {
  const address = addressLine(order);
  const support = BRAND.supportEmail;
  const items = order.items
    .map(
      (item) =>
        `${item.title} × ${item.quantity} (${item.size} / ${item.color}) ${formatEur(item.unitPriceCents * item.quantity)}`,
    )
    .join('\n');
  const discount =
    order.discountCents > 0 ? `${discountLabel(order)} −${formatEur(order.discountCents)}\n` : '';
  return [
    `Assalamu alaikum ${order.name}.`,
    '',
    `We've confirmed your Hijabi Gift order.`,
    `Order ${order.id}`,
    '',
    items,
    '',
    `Subtotal ${formatEur(order.subtotalCents)}`,
    discount.trimEnd(),
    `${shippingLabel(order)} ${shippingAmount(order)}`,
    `${totalIncLabel()} ${formatEur(order.totalCents)}`,
    '',
    fulfilmentLabel(order),
    address ?? '',
    order.giftNote ? `Gift note: ${order.giftNote}` : '',
    '',
    RETURN_POSTAGE_NOTICE,
    '',
    `Track your order: ${trackUrl(order)}`,
    '',
    `${legalDisplayName()} · ${BRAND.city}, ${BRAND.country}`,
    support,
  ]
    .filter((line) => line !== '')
    .join('\n');
}

export function orderPaidHtml(order: ReceiptOrder, options?: { inlineLogo?: boolean }) {
  const track = trackUrl(order);
  const address = addressLine(order);
  const itemRows = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid ${PALETTE.line};font-size:14px;color:${PALETTE.ink};">
            ${esc(item.title)} × ${item.quantity}
            <div style="margin-top:4px;font-size:12px;color:${PALETTE.muted};">${esc(item.size)} / ${esc(item.color)} · ${formatEur(item.unitPriceCents)} each</div>
          </td>
          <td style="padding:12px 0;border-bottom:1px solid ${PALETTE.line};font-size:14px;color:${PALETTE.ink};text-align:right;white-space:nowrap;">
            ${formatEur(item.unitPriceCents * item.quantity)}
          </td>
        </tr>`,
    )
    .join('');

  return emailChrome({
    title: 'Order confirmed',
    preheader: `We've confirmed your Hijabi Gift order.`,
    inlineLogo: options?.inlineLogo,
    inner: `<tr>
            <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:28px 28px 24px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.primary};">Order confirmed</p>
              <h1 style="margin:10px 0 0;font-size:32px;line-height:1.15;font-weight:500;color:${PALETTE.ink};">Thank you</h1>
              <p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${PALETTE.soft};">
                Assalamu alaikum ${esc(order.name)}. We've confirmed your order. A PDF receipt is attached.
              </p>
              <p style="margin:16px 0 0;display:inline-block;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${PALETTE.ink};background:${PALETTE.cream};border-radius:999px;padding:6px 12px;">Paid</p>
            </td>
          </tr>
          <tr>
            <td style="height:12px;"></td>
          </tr>
          <tr>
            <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:24px 28px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.muted};">Order</p>
              <p style="margin:8px 0 0;font-family:Consolas,Menlo,monospace;font-size:13px;color:${PALETTE.ink};word-break:break-all;">${esc(order.id)}</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;">
                ${itemRows}
                <tr>
                  <td style="padding:12px 0 4px;font-size:14px;color:${PALETTE.muted};">Subtotal</td>
                  <td style="padding:12px 0 4px;font-size:14px;color:${PALETTE.ink};text-align:right;">${formatEur(order.subtotalCents)}</td>
                </tr>
                ${
                  order.discountCents > 0
                    ? `<tr>
                  <td style="padding:4px 0;font-size:14px;color:${PALETTE.muted};">${esc(discountLabel(order))}</td>
                  <td style="padding:4px 0;font-size:14px;color:${PALETTE.ink};text-align:right;">−${formatEur(order.discountCents)}</td>
                </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:4px 0;font-size:14px;color:${PALETTE.muted};">${esc(shippingLabel(order))}</td>
                  <td style="padding:4px 0;font-size:14px;color:${PALETTE.ink};text-align:right;">${shippingAmount(order)}</td>
                </tr>
                <tr>
                  <td style="padding:12px 0 0;font-size:16px;color:${PALETTE.ink};border-top:1px solid ${PALETTE.line};">${esc(totalIncLabel())}</td>
                  <td style="padding:12px 0 0;font-size:16px;color:${PALETTE.ink};text-align:right;border-top:1px solid ${PALETTE.line};">${formatEur(order.totalCents)}</td>
                </tr>
              </table>
              <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${PALETTE.muted};">${esc(pricesIncludeVatCopy())}${vatNumberDisplay() ? ` VAT ${esc(vatNumberDisplay())}.` : ''}</p>
            </td>
          </tr>
          <tr>
            <td style="height:12px;"></td>
          </tr>
          <tr>
            <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:24px 28px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.muted};">Fulfilment</p>
              <p style="margin:8px 0 0;font-size:15px;color:${PALETTE.ink};">${esc(fulfilmentLabel(order))}</p>
              ${address ? `<p style="margin:8px 0 0;font-size:14px;line-height:1.5;color:${PALETTE.soft};">${esc(address)}</p>` : ''}
              ${order.giftNote ? `<p style="margin:12px 0 0;font-size:14px;color:${PALETTE.soft};">Gift note: ${esc(order.giftNote)}</p>` : ''}
              ${emailButton(track, 'Track your order')}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 8px 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.55;color:${PALETTE.soft};">
              ${esc(RETURN_POSTAGE_NOTICE)}
            </td>
          </tr>`,
  });
}

export function orderStatusUpdateHtml(
  order: ReceiptOrder,
  copy: { kicker: string; heading: string; body: string; extra?: string },
) {
  const track = trackUrl(order);
  return emailChrome({
    title: copy.heading,
    preheader: copy.body,
    inlineLogo: true,
    inner: `<tr>
            <td style="background:#ffffff;border:1px solid ${PALETTE.line};border-radius:16px;padding:32px 28px;">
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:${PALETTE.primary};">${esc(copy.kicker)}</p>
              <h1 style="margin:10px 0 0;font-size:32px;line-height:1.15;font-weight:500;color:${PALETTE.ink};">${esc(copy.heading)}</h1>
              <p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:${PALETTE.soft};">
                Assalamu alaikum ${esc(order.name)}. ${esc(copy.body)}
              </p>
              ${copy.extra ? `<p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${PALETTE.soft};">${esc(copy.extra)}</p>` : ''}
              <p style="margin:20px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${PALETTE.muted};word-break:break-all;">Order ${esc(order.id)}</p>
              ${emailButton(track, 'Track your order')}
            </td>
          </tr>`,
  });
}

export function orderStatusUpdateText(
  order: ReceiptOrder,
  copy: { heading: string; body: string; extra?: string },
) {
  return [
    `Assalamu alaikum ${order.name}.`,
    copy.body,
    copy.extra ?? '',
    `Order ${order.id}`,
    `Track your order: ${trackUrl(order)}`,
    `${legalDisplayName()} · ${BRAND.city}, ${BRAND.country}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
