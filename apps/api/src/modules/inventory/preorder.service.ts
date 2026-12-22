import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { availableStock, preorderAvailable } from '@hijabigift/utils';
import { StockService } from './stock.service';

const OPEN_PREORDER: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PACKING,
  OrderStatus.SHIPPED,
  OrderStatus.READY_FOR_COLLECTION,
  OrderStatus.DELIVERED,
  OrderStatus.COLLECTED,
];

@Injectable()
export class PreorderService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  async snapshot(variantId: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true, inventory: true },
    });
    if (!variant) throw new BadRequestException('That piece is not available.');
    const onHand = variant.inventory.reduce((sum, row) => sum + row.onHand, 0);
    const reserved = variant.inventory.reduce((sum, row) => sum + row.reserved, 0);
    const taken = await this.taken(variantId);
    return {
      variant,
      onHand,
      reserved,
      taken,
      available: variant.product.comingSoon
        ? preorderAvailable(variant.preorderLimit, taken, onHand, reserved)
        : availableStock(onHand, reserved),
    };
  }

  async taken(variantId: string) {
    const [paid, held] = await Promise.all([
      this.prisma.orderItem.aggregate({
        where: {
          variantId,
          order: { preorder: true, status: { in: OPEN_PREORDER } },
        },
        _sum: { quantity: true },
      }),
      this.prisma.cartItem.aggregate({
        where: {
          variantId,
          preorder: true,
          cart: { expiresAt: { gt: new Date() } },
        },
        _sum: { quantity: true },
      }),
    ]);
    return (paid._sum.quantity ?? 0) + (held._sum.quantity ?? 0);
  }

  async allocateWaiting(variantId: string) {
    const waiting = await this.prisma.order.findMany({
      where: {
        preorder: true,
        preorderStocked: false,
        status: OrderStatus.CONFIRMED,
        items: { some: { variantId } },
      },
      include: { items: true },
      orderBy: { createdAt: 'asc' },
    });
    for (const order of waiting) {
      const canFill = await this.canCommit(order.items);
      if (!canFill) continue;
      await this.prisma.$transaction(async (tx) => {
        for (const item of order.items) {
          await this.stock.reserve({
            variantId: item.variantId,
            quantity: item.quantity,
            channel: order.channel,
            refId: order.id,
          });
          await this.stock.commit(
            {
              variantId: item.variantId,
              quantity: item.quantity,
              channel: order.channel,
              refId: order.id,
            },
            tx,
          );
        }
        await tx.order.update({ where: { id: order.id }, data: { preorderStocked: true } });
      });
    }
  }

  private async canCommit(items: { variantId: string; quantity: number }[]) {
    for (const item of items) {
      const levels = await this.prisma.inventoryLevel.findMany({ where: { variantId: item.variantId } });
      const onHand = levels.reduce((sum, row) => sum + row.onHand, 0);
      const reserved = levels.reduce((sum, row) => sum + row.reserved, 0);
      if (availableStock(onHand, reserved) < item.quantity) return false;
    }
    return true;
  }
}
