import { Inject, Injectable, Logger } from '@nestjs/common';
import { OrderStatus, SalesChannel } from '@prisma/client';
import { MailService } from '../../common/mail.service';
import { PrismaService } from '../../prisma/prisma.service';

export const ABANDON_AFTER_MS = 60 * 60 * 1000;
const RECOVERY_CHANNELS: SalesChannel[] = [SalesChannel.WEB, SalesChannel.MOBILE];
const BATCH = 40;

export function abandonCutoff(now = new Date()) {
  return new Date(now.getTime() - ABANDON_AFTER_MS);
}

@Injectable()
export class AbandonedCartService {
  private readonly log = new Logger(AbandonedCartService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MailService) private readonly mail: MailService,
  ) {}

  async recover(now = new Date()) {
    const cutoff = abandonCutoff(now);
    const checkouts = await this.recoverCheckouts(cutoff);
    const carts = await this.recoverCarts(cutoff);
    if (checkouts.sent || carts.sent) {
      this.log.log(`Abandoned recovery sent ${checkouts.sent} checkout and ${carts.sent} cart emails`);
    }
    return { checkouts, carts };
  }

  private async recoverCheckouts(cutoff: Date) {
    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.PENDING_PAYMENT,
        recoveryEmailSentAt: null,
        createdAt: { lte: cutoff },
        channel: { in: RECOVERY_CHANNELS },
        email: { not: '' },
      },
      include: { items: { select: { title: true, quantity: true } } },
      orderBy: { createdAt: 'asc' },
      take: BATCH,
    });

    let sent = 0;
    for (const order of orders) {
      if (!order.email || order.email.endsWith('@hijabigift.invalid') || order.email === 'pos@hijabigift.com') {
        continue;
      }
      const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
      const href = `${origin}/order/${order.id}?token=${encodeURIComponent(order.trackingToken)}`;
      const pieces = order.items.map((item) => `${item.title} × ${item.quantity}`).join(', ');
      const result = await this.mail.sendAbandonedCheckout(order.email, {
        name: order.name,
        href,
        pieces,
      });
      if (result && 'ok' in result && result.ok) {
        await this.prisma.order.update({
          where: { id: order.id },
          data: { recoveryEmailSentAt: new Date() },
        });
        sent += 1;
      }
    }
    return { checked: orders.length, sent };
  }

  private async recoverCarts(cutoff: Date) {
    const carts = await this.prisma.cart.findMany({
      where: {
        channel: { in: RECOVERY_CHANNELS },
        userId: { not: null },
        recoveryEmailSentAt: null,
        updatedAt: { lte: cutoff },
        items: { some: {} },
        orders: { none: { status: { not: OrderStatus.CANCELLED } } },
        user: {
          marketingOptIn: true,
          deletedAt: null,
          emailVerified: true,
        },
      },
      include: {
        user: { select: { email: true, name: true } },
        items: { include: { variant: { include: { product: { select: { title: true } } } } } },
      },
      orderBy: { updatedAt: 'asc' },
      take: BATCH,
    });

    let sent = 0;
    for (const cart of carts) {
      const email = cart.user?.email;
      if (!email || email.endsWith('@hijabigift.invalid')) continue;
      const origin = (process.env.WEB_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
      const href = `${origin}/cart`;
      const pieces = cart.items
        .map((item) => `${item.variant.product.title} × ${item.quantity}`)
        .join(', ');
      const result = await this.mail.sendAbandonedCart(email, {
        name: cart.user?.name ?? 'there',
        href,
        pieces,
      });
      if (result && 'ok' in result && result.ok) {
        await this.prisma.cart.update({
          where: { id: cart.id },
          data: { recoveryEmailSentAt: new Date() },
        });
        sent += 1;
      }
    }
    return { checked: carts.length, sent };
  }
}
