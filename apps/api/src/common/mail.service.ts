import { Injectable, Logger } from '@nestjs/common';
import { SalesChannel } from '@prisma/client';
import { BRAND, PALETTE, carrierLabel, carrierTrackUrl } from '@hijabigift/config';
import { brandMarkPng } from './brand-assets';
import { orderPaidHtml, orderPaidText, orderStatusUpdateHtml, orderStatusUpdateText } from './receipt-html';
import { buildReceiptPdf } from './receipt-pdf';
import { receiptFilename, toReceiptOrder, type ReceiptOrder } from './receipt';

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

    const attachments: Array<{
      filename: string;
      content: string;
      content_type: string;
      content_id?: string;
      content_disposition?: 'inline' | 'attachment';
    }> = [];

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

    if (mark) {
      attachments.push({
        filename: 'hijabi-gift-mark.png',
        content: mark.toString('base64'),
        content_type: 'image/png',
        content_id: 'brand-mark',
        content_disposition: 'inline',
      });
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
    const safe = url.replace(/&/g, '&amp;');
    const html = brandedNoticeHtml(
      'Reset your password',
      'Use this link to choose a new Hijabi Gift password. It expires in one hour. If you did not ask for this, ignore the email.',
      safe,
      'Choose a new password',
    );
    const text = `Assalamu alaikum.\n\nChoose a new Hijabi Gift password (expires in one hour):\n${url}\n\nIf you did not ask for this, ignore this email.`;
    const result = await this.send(to, 'Reset your password · Hijabi Gift', html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Password reset link (email skipped): ${url}`);
    }
    return result;
  }

  async sendEmailVerification(to: string, url: string) {
    const safe = url.replace(/&/g, '&amp;');
    const html = brandedNoticeHtml(
      'Verify your email',
      'Confirm this email for your Hijabi Gift account. The link expires in 24 hours. If you did not create an account, ignore this email.',
      safe,
      'Verify email',
    );
    const text = `Assalamu alaikum.\n\nConfirm this email for your Hijabi Gift account (expires in 24 hours):\n${url}\n\nIf you did not create an account, ignore this email.`;
    const result = await this.send(to, 'Verify your email · Hijabi Gift', html, { text });
    if (result && 'skipped' in result && result.skipped) {
      this.log.log(`Email verification link (email skipped): ${url}`);
    }
    return result;
  }

  async sendComingSoonWatch(to: string, title: string, slug: string, variantLabel?: string) {
    const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
    const href = `${origin}/product/${slug}`;
    const piece = variantLabel ? `${title} (${variantLabel})` : title;
    const html = brandedNoticeHtml(
      'We will write when it is in Dublin',
      `${escapeHtml(piece)} is coming soon. This is a queue place, not a hold. We saved ${escapeHtml(to)} and will email you when leftover stock is ready to buy.`,
      href,
      'View the piece',
    );
    const text = `Assalamu alaikum.\n\n${piece} is coming soon. This is a queue place, not a hold. We will email ${to} when leftover stock is ready to buy:\n${href}\n`;
    return this.send(to, `${title} · coming soon · Hijabi Gift`, html, { text });
  }

  async sendComingSoonReady(to: string, title: string, slug: string) {
    const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
    const href = `${origin}/product/${slug}`;
    const html = brandedNoticeHtml(
      'Now in Dublin',
      `${escapeHtml(title)} is ready to buy.`,
      href,
      'Shop this piece',
    );
    const text = `Assalamu alaikum.\n\n${title} is ready to buy:\n${href}\n`;
    return this.send(to, `${title} is ready · Hijabi Gift`, html, { text });
  }

  async sendContactEnquiry(input: { name: string; email: string; phone?: string; message: string }) {
    const to = process.env.CONTACT_TO ?? process.env.EMAIL_REPLY_TO ?? BRAND.supportEmail;
    const phone = input.phone ? `<p>Phone: ${escapeHtml(input.phone)}</p>` : '';
    const html = `<p>Storefront message from ${escapeHtml(input.name)}.</p><p>Email: ${escapeHtml(input.email)}</p>${phone}<p>${escapeHtml(input.message).replace(/\n/g, '<br/>')}</p>`;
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
      attachments?: Array<{
        filename: string;
        content: string;
        content_type: string;
        content_id?: string;
        content_disposition?: 'inline' | 'attachment';
      }>;
    },
  ) {
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      this.log.log(`Email skipped (RESEND_API_KEY unset): ${subject} → ${to}`);
      return { skipped: true };
    }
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
        attachments: extras?.attachments?.length ? extras.attachments : undefined,
      }),
    });
    if (!res.ok) {
      this.log.error(`Resend ${res.status} ${await res.text()}`);
      return { ok: false };
    }
    return { ok: true };
  }
}

function brandedNoticeHtml(heading: string, body: string, href: string, cta: string) {
  return `<!doctype html><html><body style="margin:0;background:${PALETTE.cream};padding:24px">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;padding:32px;font-family:Georgia,serif;color:${PALETTE.ink}">
    <p style="letter-spacing:.18em;font-size:11px;text-transform:uppercase;color:${PALETTE.primary}">Hijabi Gift · Dublin</p>
    <h1 style="font-size:28px;font-weight:normal">${heading}</h1>
    <p style="line-height:1.5">${body}</p>
    <p><a href="${href}" style="color:${PALETTE.primary}">${cta}</a></p>
    <p style="font-size:12px;color:${PALETTE.primary}">${BRAND.supportEmail}</p>
  </div></body></html>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
