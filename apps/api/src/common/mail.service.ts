import { Injectable, Logger } from '@nestjs/common';
import { SalesChannel } from '@prisma/client';
import { BRAND, carrierLabel, carrierTrackUrl } from '@hijabigift/config';
import { brandMarkPng } from './brand-assets';
import {
  contactEnquiryHtml,
  noticeEmailHtml,
  orderPaidHtml,
  orderPaidText,
  orderStatusUpdateHtml,
  orderStatusUpdateText,
} from './receipt-html';
import { buildReceiptPdf } from './receipt-pdf';
import { receiptFilename, toReceiptOrder, type ReceiptOrder } from './receipt';

type MailAttachment = {
  filename: string;
  content: string;
  content_type: string;
  content_id?: string;
  content_disposition?: 'inline' | 'attachment';
};

@Injectable()
export class MailService {
  private readonly log = new Logger(MailService.name);

  async sendOrderPaid(
    order: ReceiptOrder & {
      channel: SalesChannel;
    },
    options?: { to?: string },
  ) {
    const to = options?.to?.trim() || order.email;
    if (!options?.to && order.channel === SalesChannel.POS && (!to || to === 'pos@hijabigift.com')) {
      return { skipped: true };
    }
    const receipt = toReceiptOrder({ ...order, email: to });
    const mark = brandMarkPng();
    const html = orderPaidHtml(receipt, { inlineLogo: Boolean(mark) });
    const text = orderPaidText(receipt);

    const attachments: MailAttachment[] = [];

    try {
      const pdf = await buildReceiptPdf(receipt);
      attachments.push({
        filename: receiptFilename(receipt),
        content: pdf.toString('base64'),
        content_type: 'application/pdf',
        content_disposition: 'attachment',
      });
    } catch (err) {
      this.log.error(`Receipt PDF failed for ${receipt.id}: ${err instanceof Error ? err.message : err}`);
    }

    return this.send(to, 'Order confirmed · Hijabi Gift', html, { text, attachments });
  }

  async sendOrderStatus(
    order: ReceiptOrder & {
      channel: SalesChannel;
      shipments?: { carrier?: string | null; trackingNo?: string | null }[];
    },
  ) {
    if (order.channel === SalesChannel.POS && (!order.email || order.email === 'pos@hijabigift.com')) {
      return { skipped: true };
    }
    const receipt = toReceiptOrder(order);
    const ready = receipt.status === 'READY_FOR_COLLECTION';
    const courier = carrierTrackUrl(receipt.carrier, receipt.trackingNo);
    const extra = ready
      ? undefined
      : receipt.trackingNo
        ? `${carrierLabel(receipt.carrier) || 'Courier'} ${receipt.trackingNo}${courier ? ` · ${courier}` : ''}`
        : undefined;
    const copy = ready
      ? {
          kicker: 'Ready to collect',
          heading: 'Ready in Dublin',
          body: "Your order is ready to collect. Bring this email or your order number.",
        }
      : {
          kicker: 'Shipped',
          heading: 'On its way',
          body: "We've dispatched your Hijabi Gift order.",
          extra,
        };
    const html = orderStatusUpdateHtml(receipt, copy);
    const text = orderStatusUpdateText(receipt, copy);
    const subject = ready ? 'Ready to collect · Hijabi Gift' : 'Your order is on its way · Hijabi Gift';
    return this.send(receipt.email, subject, html, { text });
  }

  async sendPasswordReset(to: string, url: string) {
    const html = noticeEmailHtml({
      kicker: 'Account',
      heading: 'Reset your password',
      body: 'Use this button to choose a new Hijabi Gift password. It expires in one hour. If you did not ask for this, ignore the email.',
      href: url,
      cta: 'Choose a new password',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\nChoose a new Hijabi Gift password (expires in one hour):\n${url}\n\nIf you did not ask for this, ignore this email.`;
    const result = await this.send(to, 'Reset your password · Hijabi Gift', html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Password reset link (email skipped): ${url}`);
    }
    return result;
  }

  async sendStaffInvite(to: string, input: { name: string; roleName: string; url: string }) {
    const first = input.name.trim().split(/\s+/)[0] || 'there';
    const html = noticeEmailHtml({
      kicker: 'Invitation',
      heading: `Join Hijabi Gift as ${input.roleName}`,
      body: `Assalamu alaikum ${first}. You have been invited to a ${input.roleName} account. Open the link to choose a password. It expires in 7 days. If you were not expecting this, ignore the email.`,
      href: input.url,
      cta: 'Accept invitation',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum ${first}.\n\nYou have been invited to a Hijabi Gift ${input.roleName} account. Choose a password (expires in 7 days):\n${input.url}\n\nIf you were not expecting this, ignore this email.`;
    const result = await this.send(to, `You're invited · Hijabi Gift`, html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Staff invite link (email skipped): ${input.url}`);
    } else if (result && 'ok' in result && result.ok === false && process.env.NODE_ENV !== 'production') {
      this.log.log(`Staff invite link (email failed): ${input.url}`);
    }
    return result;
  }

  async sendEmailVerification(to: string, url: string) {
    const html = noticeEmailHtml({
      kicker: 'Account',
      heading: 'Verify your email',
      body: 'Confirm this email for your Hijabi Gift account. The link expires in 24 hours. If you did not create an account, ignore this email.',
      href: url,
      cta: 'Verify email',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\nConfirm this email for your Hijabi Gift account (expires in 24 hours):\n${url}\n\nIf you did not create an account, ignore this email.`;
    const result = await this.send(to, 'Verify your email · Hijabi Gift', html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Email verification link (email skipped): ${url}`);
    }
    return result;
  }

  async sendEmailChangeVerification(to: string, url: string) {
    const html = noticeEmailHtml({
      kicker: 'Account',
      heading: 'Confirm your new email',
      body: 'Use this button to confirm the new email on your Hijabi Gift account. The link expires in 24 hours. Your current email stays in place until you confirm. If you did not ask for this, ignore the email.',
      href: url,
      cta: 'Confirm new email',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\nConfirm the new email on your Hijabi Gift account (expires in 24 hours):\n${url}\n\nYour current email stays in place until you confirm. If you did not ask for this, ignore this email.`;
    const result = await this.send(to, 'Confirm your new email · Hijabi Gift', html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Email change verification link (email skipped): ${url}`);
    }
    return result;
  }

  async sendEmailChangeNotice(to: string, nextEmail: string) {
    const html = noticeEmailHtml({
      kicker: 'Account',
      heading: 'Email change requested',
      body: `Someone asked to change this Hijabi Gift account email to ${nextEmail}. The current email stays in place until the new address is confirmed. If this was not you, reset your password.`,
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\nSomeone asked to change this Hijabi Gift account email to ${nextEmail}. The current email stays in place until the new address is confirmed. If this was not you, reset your password.`;
    return this.send(to, 'Email change requested · Hijabi Gift', html, { text });
  }

  async sendComingSoonWatch(to: string, title: string, slug: string, variantLabel?: string) {
    const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
    const href = `${origin}/product/${slug}`;
    const piece = variantLabel ? `${title} (${variantLabel})` : title;
    const html = noticeEmailHtml({
      kicker: 'Coming soon',
      heading: 'We will write when it is in Dublin',
      body: `${piece} is coming soon. This is a queue place, not a hold. We saved ${to} and will email you when leftover stock is ready to buy.`,
      href,
      cta: 'View the piece',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\n${piece} is coming soon. This is a queue place, not a hold. We will email ${to} when leftover stock is ready to buy:\n${href}\n`;
    return this.send(to, `${title} · coming soon · Hijabi Gift`, html, { text });
  }

  async sendComingSoonReady(to: string, title: string, slug: string) {
    const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
    const href = `${origin}/product/${slug}`;
    const html = noticeEmailHtml({
      kicker: 'Now in Dublin',
      heading: 'Ready to buy',
      body: `${title} is ready to buy.`,
      href,
      cta: 'Shop this piece',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum.\n\n${title} is ready to buy:\n${href}\n`;
    return this.send(to, `${title} is ready · Hijabi Gift`, html, { text });
  }

  async sendAbandonedCheckout(to: string, input: { name: string; href: string; pieces: string }) {
    const first = input.name.trim().split(/\s+/)[0] || 'there';
    const body = input.pieces
      ? `Assalamu alaikum ${first}. You started checkout and payment was not completed. ${input.pieces}. The 15-minute hold has ended, so finish payment if you still want these pieces.`
      : `Assalamu alaikum ${first}. You started checkout and payment was not completed. Finish payment if you still want this order.`;
    const html = noticeEmailHtml({
      kicker: 'Checkout',
      heading: 'Your order is waiting',
      body,
      href: input.href,
      cta: 'Finish checkout',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum ${first}.\n\nYou started a Hijabi Gift checkout and payment was not completed.\n${input.pieces ? `${input.pieces}\n` : ''}\nFinish checkout:\n${input.href}\n`;
    return this.send(to, 'Your checkout is waiting · Hijabi Gift', html, { text });
  }

  async sendAbandonedCart(to: string, input: { name: string; href: string; pieces: string }) {
    const first = input.name.trim().split(/\s+/)[0] || 'there';
    const body = input.pieces
      ? `Assalamu alaikum ${first}. You left pieces in your Hijabi Gift cart: ${input.pieces}. Sign in and open your cart to finish. You can turn off email updates in your account.`
      : `Assalamu alaikum ${first}. You left pieces in your Hijabi Gift cart. Sign in and open your cart to finish. You can turn off email updates in your account.`;
    const html = noticeEmailHtml({
      kicker: 'Your bag',
      heading: 'Pieces are still in your cart',
      body,
      href: input.href,
      cta: 'Return to cart',
      inlineLogo: Boolean(brandMarkPng()),
    });
    const text = `Assalamu alaikum ${first}.\n\nYou left pieces in your Hijabi Gift cart.\n${input.pieces ? `${input.pieces}\n` : ''}\nReturn to cart:\n${input.href}\n\nYou can turn off email updates in your account.`;
    return this.send(to, 'Your cart is waiting · Hijabi Gift', html, { text });
  }

  async sendContactEnquiry(input: { name: string; email: string; phone?: string; message: string }) {
    const to = process.env.CONTACT_TO ?? process.env.EMAIL_REPLY_TO ?? BRAND.supportEmail;
    const html = contactEnquiryHtml(input);
    const text = `Storefront message from ${input.name}.\nEmail: ${input.email}\n${input.phone ? `Phone: ${input.phone}\n` : ''}\n${input.message}`;
    const result = await this.send(to, `Contact · ${input.name} · Hijabi Gift`, html, {
      text,
      replyTo: input.email,
    });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Contact enquiry (email skipped) from ${input.email}: ${input.message.slice(0, 200)}`);
    }
    return result;
  }

  async send(
    to: string,
    subject: string,
    html: string,
    extras?: {
      text?: string;
      replyTo?: string;
      attachments?: MailAttachment[];
    },
  ) {
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      this.log.log(`Email skipped (RESEND_API_KEY unset): ${subject} → ${to}`);
      return { skipped: true };
    }
    const attachments = withBrandMark(html, extras?.attachments);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? 'Hijabi Gift <info@hijabigift.com>',
        to: [to],
        reply_to: extras?.replyTo ?? process.env.EMAIL_REPLY_TO ?? 'info@hijabigift.com',
        subject,
        html,
        text: extras?.text,
        attachments: attachments.length ? attachments : undefined,
      }),
    });
    if (!res.ok) {
      this.log.error(`Resend ${res.status} ${await res.text()}`);
      return { ok: false };
    }
    return { ok: true };
  }
}

function withBrandMark(html: string, attachments?: MailAttachment[]) {
  const existing = attachments ?? [];
  if (!html.includes('cid:brand-mark') || existing.some((item) => item.content_id === 'brand-mark')) {
    return existing;
  }
  const mark = brandMarkPng();
  if (!mark) return existing;
  return [
    ...existing,
    {
      filename: 'hijabi-gift-mark.png',
      content: mark.toString('base64'),
      content_type: 'image/png',
      content_id: 'brand-mark',
      content_disposition: 'inline',
    },
  ];
}
