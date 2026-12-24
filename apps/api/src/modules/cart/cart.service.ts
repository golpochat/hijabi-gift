import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { SalesChannel } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { StockService } from '../inventory/stock.service';
import { PreorderService } from '../inventory/preorder.service';
import { BRAND } from '@hijabigift/config';
import { availableStock } from '@hijabigift/utils';

type CartAccess = { userId?: string; sessionKey?: string; internal?: boolean; channel?: SalesChannel };

const CART_INCLUDE = {
  items: {
    include: {
      variant: {
        include: {
          inventory: true,
          product: { include: { images: { orderBy: { sortOrder: 'asc' as const }, take: 1 } } },
        },
      },
    },
  },
};

@Injectable()
export class CartService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StockService) private readonly stock: StockService,
    @Inject(PreorderService) private readonly preorder: PreorderService,
  ) {}

  async getOrCreate(opts: {
    cartId?: string;
    userId?: string;
    channel?: SalesChannel;
    sessionKey?: string;
    internal?: boolean;
  }) {
    if (opts.cartId) {
      const existing = await this.prisma.cart.findUnique({
        where: { id: opts.cartId },
        include: CART_INCLUDE,
      });
      if (existing) {
        await this.assertAccess(existing, { ...opts, internal: opts.internal || opts.channel === SalesChannel.WHATSAPP });
        const attached = await this.attachOwner(existing, opts.userId);
        const recovered = await this.recoverOwnedCart(attached, opts);
        return await this.toDto(await this.stampShopperChannel(recovered, opts.channel));
      }
    }
    if (opts.sessionKey) {
      const bySession = await this.prisma.cart.findFirst({
        where: { sessionKey: opts.sessionKey },
        include: CART_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      });
      if (bySession) {
        const attached = await this.attachOwner(bySession, opts.userId);
        const recovered = await this.recoverOwnedCart(attached, opts);
        return await this.toDto(await this.stampShopperChannel(recovered, opts.channel));
      }
    }
    if (opts.userId) {
      const owned = await this.prisma.cart.findFirst({
        where: {
          userId: opts.userId,
          channel: opts.channel ?? SalesChannel.WEB,
          items: { some: {} },
        },
        include: CART_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      });
      if (owned) return await this.toDto(owned);
    }
    const cart = await this.prisma.cart.create({
      data: {
        userId: opts.userId,
        channel: opts.channel ?? SalesChannel.WEB,
        sessionKey: opts.sessionKey,
        expiresAt: new Date(Date.now() + BRAND.reservationMinutes * 60 * 1000),
      },
      include: CART_INCLUDE,
    });
    return await this.toDto(cart);
  }

  async add(
    cartId: string,
    variantId: string,
    quantity: number,
    channel: SalesChannel = SalesChannel.WEB,
    access?: CartAccess,
  ) {
    const cart = await this.prisma.cart.findUnique({ where: { id: cartId } });
    if (!cart) throw new NotFoundException('Cart not found');
    this.assertAccess(cart, { ...access, channel });
    await this.stampShopperChannel(cart, channel);
    const sellable = await this.assertSellable(variantId);
    await this.assertCartMix(cartId, sellable.preorder);
    const existing = await this.prisma.cartItem.findFirst({ where: { cartId, variantId } });
    const nextQty = (existing?.quantity ?? 0) + quantity;
    const hold = await this.hold(variantId, quantity, channel, cartId, sellable.preorder);
    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty, reserved: hold.reserved, preorder: sellable.preorder },
      });
    } else {
      await this.prisma.cartItem.create({
        data: { cartId, variantId, quantity, reserved: hold.reserved, preorder: sellable.preorder },
      });
    }
    await this.prisma.cart.update({
      where: { id: cartId },
      data: { expiresAt: new Date(Date.now() + BRAND.reservationMinutes * 60 * 1000) },
    });
    return this.getOrCreate({ cartId, ...access, internal: true });
  }

  async setQty(
    cartId: string,
    itemId: string,
    quantity: number,
    channel: SalesChannel = SalesChannel.WEB,
    access?: CartAccess,
  ) {
    const cart = await this.prisma.cart.findUnique({ where: { id: cartId } });
    if (!cart) throw new NotFoundException('Cart not found');
    this.assertAccess(cart, access);
    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cartId } });
    if (!item) throw new NotFoundException();
    if (quantity < 1) return this.remove(cartId, itemId, channel, access);
    const delta = quantity - item.quantity;
    const expired = Boolean(cart.expiresAt && cart.expiresAt.getTime() < Date.now());
    const sellable = delta > 0 || !item.reserved || expired ? await this.assertSellable(item.variantId) : { preorder: item.preorder };
    let reserved = item.reserved;
    if (item.preorder && !item.reserved) {
      const need = expired ? quantity : Math.max(0, delta);
      if (need > 0) {
        const hold = await this.hold(item.variantId, need, channel, cartId, true);
        reserved = hold.reserved;
      }
    } else if (!item.reserved) {
      const hold = await this.hold(item.variantId, quantity, channel, cartId, sellable.preorder || item.preorder);
      reserved = hold.reserved;
    } else if (delta > 0) {
      await this.hold(item.variantId, delta, channel, cartId, item.preorder);
    } else if (delta < 0 && item.reserved) {
      await this.stock.release({ variantId: item.variantId, quantity: -delta, channel, refId: cartId });
    }
    await this.prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity, reserved, preorder: item.preorder },
    });
    await this.prisma.cart.update({
      where: { id: cartId },
      data: { expiresAt: new Date(Date.now() + BRAND.reservationMinutes * 60 * 1000) },
    });
    return this.getOrCreate({ cartId, ...access, internal: true });
  }

  async remove(
    cartId: string,
    itemId: string,
    channel: SalesChannel = SalesChannel.WEB,
    access?: CartAccess,
  ) {
    const cart = await this.prisma.cart.findUnique({ where: { id: cartId } });
    if (!cart) throw new NotFoundException('Cart not found');
    this.assertAccess(cart, access);
    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cartId } });
    if (!item) throw new NotFoundException();
    if (item.reserved) {
      await this.stock.release({
        variantId: item.variantId,
        quantity: item.quantity,
        channel,
        refId: cartId,
      });
    }
    await this.prisma.cartItem.delete({ where: { id: item.id } });
    return this.getOrCreate({ cartId, ...access, internal: true });
  }

  async expireStale() {
    const stale = await this.prisma.cart.findMany({
      where: { expiresAt: { lt: new Date() }, items: { some: { reserved: true } } },
      include: { items: true },
    });
    for (const cart of stale) {
      for (const item of cart.items) {
        if (item.reserved) {
          await this.stock.release({
            variantId: item.variantId,
            quantity: item.quantity,
            channel: cart.channel,
            refId: cart.id,
          });
          await this.prisma.cartItem.update({ where: { id: item.id }, data: { reserved: false } });
        }
      }
    }
    return { released: stale.length };
  }

  private async stampShopperChannel<T extends { id: string; channel: SalesChannel }>(cart: T, channel?: SalesChannel) {
    if (channel !== SalesChannel.MOBILE) return cart;
    if (cart.channel !== SalesChannel.WEB) return cart;
    const updated = await this.prisma.cart.update({
      where: { id: cart.id },
      data: { channel: SalesChannel.MOBILE },
      include: CART_INCLUDE,
    });
    return { ...cart, ...updated, channel: SalesChannel.MOBILE };
  }

  private async attachOwner<T extends { id: string; userId: string | null }>(cart: T, userId?: string) {
    if (!userId || cart.userId) return cart;
    await this.prisma.cart.update({ where: { id: cart.id }, data: { userId } });
    return { ...cart, userId };
  }

  private async recoverOwnedCart<T extends { id: string; items: unknown[] }>(
    cart: T,
    opts: { userId?: string; channel?: SalesChannel },
  ) {
    if (!opts.userId || cart.items.length > 0) return cart;
    const owned = await this.prisma.cart.findFirst({
      where: {
        userId: opts.userId,
        channel: opts.channel ?? SalesChannel.WEB,
        id: { not: cart.id },
        items: { some: {} },
      },
      include: CART_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
    return owned ?? cart;
  }

  private assertAccess(
    cart: { userId: string | null; sessionKey: string | null; channel: SalesChannel },
    access?: CartAccess,
  ) {
    if (access?.internal) return;
    if (cart.channel === SalesChannel.WHATSAPP || cart.channel === SalesChannel.POS) return;
    if (cart.userId && access?.userId === cart.userId) return;
    if (cart.sessionKey && access?.sessionKey === cart.sessionKey) return;
    throw new ForbiddenException('Cart does not belong to this session');
  }

  private async toDto(cart: {
    id: string;
    channel: SalesChannel;
    expiresAt: Date | null;
    items: {
      id: string;
      quantity: number;
      variantId: string;
      reserved: boolean;
      preorder: boolean;
      variant: {
        sku: string;
        size: string;
        color: string;
        priceCents: number;
        inventory: { onHand: number; reserved: number }[];
        product: { slug: string; title: string; comingSoon: boolean; images: { url: string; alt: string }[] };
      };
    }[];
  }) {
    const items = await Promise.all(
      cart.items.map(async (i) => {
        const image = i.variant.product.images[0];
        const onHand = i.variant.inventory.reduce((sum, row) => sum + row.onHand, 0);
        const reservedStock = i.variant.inventory.reduce((sum, row) => sum + row.reserved, 0);
        const free = availableStock(onHand, reservedStock);
        const snap = i.preorder ? await this.preorder.snapshot(i.variantId) : null;
        return {
          id: i.id,
          variantId: i.variantId,
          sku: i.variant.sku,
          slug: i.variant.product.slug,
          title: i.variant.product.title,
          size: i.variant.size,
          color: i.variant.color,
          quantity: i.quantity,
          unitPriceCents: i.variant.priceCents,
          imageUrl: image?.url ?? null,
          imageAlt: image?.alt ?? i.variant.product.title,
          reserved: i.reserved,
          preorder: i.preorder,
          available: snap ? snap.available + i.quantity : free + (i.reserved ? i.quantity : 0),
        };
      }),
    );
    return {
      id: cart.id,
      channel: cart.channel.toLowerCase(),
      expiresAt: cart.expiresAt?.toISOString() ?? null,
      items,
      subtotalCents: items.reduce((s, i) => s + i.unitPriceCents * i.quantity, 0),
    };
  }

  private async assertSellable(variantId: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
    if (!variant?.active || !variant.product.published) {
      throw new BadRequestException('That piece is not available.');
    }
    if (variant.product.comingSoon) {
      if (variant.preorderLimit < 1) {
        throw new BadRequestException('That piece is coming soon. Leave your email on the product page.');
      }
      return { preorder: true };
    }
    return { preorder: false };
  }

  private async assertCartMix(cartId: string, preorder: boolean) {
    const other = await this.prisma.cartItem.findFirst({
      where: { cartId, preorder: !preorder },
    });
    if (other) {
      throw new BadRequestException('Pre-order pieces need their own bag. Finish or clear the current cart first.');
    }
  }

  private async hold(
    variantId: string,
    quantity: number,
    channel: SalesChannel,
    cartId: string,
    preorder: boolean,
  ) {
    if (!preorder) {
      await this.stock.reserve({ variantId, quantity, channel, refId: cartId });
      return { reserved: true };
    }
    const snap = await this.preorder.snapshot(variantId);
    if (snap.available < quantity) {
      throw new BadRequestException('That pre-order size is fully reserved.');
    }
    if (snap.onHand > 0) {
      await this.stock.reserve({ variantId, quantity, channel, refId: cartId });
      return { reserved: true };
    }
    return { reserved: false };
  }
}
