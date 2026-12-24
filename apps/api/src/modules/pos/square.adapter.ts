import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { LocationType, OrderStatus, SalesChannel } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { StockService } from '../inventory/stock.service';
import { OrdersService } from '../orders/orders.service';
import { CommerceService } from '../commerce/commerce.service';
import { PaymentsService } from '../payments/payments.service';
import type { PosAdapter, PosSaleInput } from './pos-adapter';
import { buildEscPosReceipt, tillTicketNo } from './escpos-receipt';
import { ThermalPrinterService } from './thermal-printer';
import { MailService } from '../../common/mail.service';
import { writeAudit } from '../../common/audit';
import { SHOP_LOCATION_CODE } from '../inventory/stock.service';

const TILL_EMAIL = 'pos@hijabigift.com';

@Injectable()
export class SquarePosAdapter implements PosAdapter {
  name = 'square';

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StockService) private readonly stock: StockService,
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(ThermalPrinterService) private readonly printer: ThermalPrinterService,
    @Inject(CommerceService) private readonly commerce: CommerceService,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
    @Inject(MailService) private readonly mail: MailService,
  ) {}

  async quote(input: {
    lines: { sku: string; quantity: number }[];
    fulfillment: 'DELIVERY' | 'COLLECTION';
    county?: string;
    promoCode?: string;
  }) {
    const variants = await this.prisma.productVariant.findMany({
      where: { sku: { in: input.lines.map((l) => l.sku) } },
    });
    const subtotal = input.lines.reduce((sum, line) => {
      const variant = variants.find((v) => v.sku === line.sku);
      if (!variant) throw new BadRequestException(`Unknown SKU ${line.sku}`);
      return sum + variant.priceCents * line.quantity;
    }, 0);
    return this.commerce.price({ id: 'pos-till', subtotalCents: subtotal }, input.fulfillment, input.county, input.promoCode);
  }

  async onSale(input: PosSaleInput, cashierId?: string) {
    const existing = await this.prisma.posSale.findUnique({ where: { externalId: input.externalId } });
    if (existing) return { orderId: existing.orderId };

    const variants = await this.prisma.productVariant.findMany({
      where: { sku: { in: input.lines.map((l) => l.sku) } },
      include: { product: true },
    });
    const locationId = await this.resolveTillLocation(input);
    const fulfillment = input.fulfillment ?? 'COLLECTION';
    const paymentMethod = input.paymentMethod ?? 'CASH';
    await this.commerce.assertFulfilment(fulfillment, SalesChannel.POS);
    await this.commerce.assertPublicPayment(paymentMethod, SalesChannel.POS);
    const cart = await this.prisma.cart.create({
      data: { channel: SalesChannel.POS },
    });
    const reserved: { variantId: string; quantity: number }[] = [];
    let orderCreated = false;
    try {
      for (const line of input.lines) {
        const variant = variants.find((v) => v.sku === line.sku);
        if (!variant) throw new BadRequestException(`Unknown SKU ${line.sku}`);
        if (!variant.active || !variant.product.published || variant.product.comingSoon) {
          throw new BadRequestException(`${line.sku} is not available to sell.`);
        }
        await this.stock.reserve({
          variantId: variant.id,
          quantity: line.quantity,
          channel: SalesChannel.POS,
          refId: cart.id,
          locationId,
        });
        reserved.push({ variantId: variant.id, quantity: line.quantity });
        await this.prisma.cartItem.create({
          data: { cartId: cart.id, variantId: variant.id, quantity: line.quantity, reserved: true },
        });
      }
      const email = input.email?.trim() || TILL_EMAIL;
      const order = await this.orders.checkout(
        {
          cartId: cart.id,
          fulfillment,
          email,
          name: input.name ?? 'Walk-in',
          phone: input.phone,
          paymentMethod,
          promoCode: input.promoCode,
          county: input.county,
          address:
            fulfillment === 'DELIVERY' && input.address
              ? {
                  line1: input.address.line1,
                  line2: input.address.line2,
                  city: input.address.city,
                  county: input.address.county,
                  eircode: input.address.eircode,
                  country: 'IE',
                  label: input.address.label ?? 'HOME',
                }
              : undefined,
        },
        undefined,
        SalesChannel.POS,
      );
      orderCreated = true;
      if (paymentMethod === 'CASH') {
        await this.orders.confirmPaid(order.id, input.externalId, `pos:${input.externalId}`);
      }
      await this.prisma.posSale.create({
        data: {
          orderId: order.id,
          deviceId: input.deviceId,
          externalId: input.externalId,
          raw: { ...input, locationId, cashierId } as object,
        },
      });
      if (cashierId) {
        await writeAudit(this.prisma, {
          actorId: cashierId,
          action: 'pos.sale',
          entity: 'Order',
          entityId: order.id,
        });
      }
      if (paymentMethod === 'CARD') {
        const pay = await this.payments.createCheckoutSession(order.id, { token: order.trackingToken });
        return { orderId: order.id, trackingToken: order.trackingToken, paymentMethod, payUrl: pay.url, mock: pay.mock };
      }
      return { orderId: order.id, trackingToken: order.trackingToken, paymentMethod };
    } catch (err) {
      if (!orderCreated) {
        for (const line of reserved) {
          await this.stock.release({
            variantId: line.variantId,
            quantity: line.quantity,
            channel: SalesChannel.POS,
            refId: cart.id,
            locationId,
          });
        }
      }
      throw err;
    }
  }

  async onRefund(externalId: string, amountCents: number) {
    const sale = await this.prisma.posSale.findUnique({ where: { externalId } });
    if (!sale) return;
    await this.orders.refund(sale.orderId, amountCents, 'POS refund');
  }

  async pushInventorySnapshot() {
    /* Square catalog sync is vendor-specific; Hijabi Gift DB remains source of truth. */
  }

  async upsertCustomer(phone: string, name: string, email?: string) {
    await this.prisma.user.upsert({
      where: { phone },
      create: { phone, name, email: email ?? `${phone.replace(/\D/g, '')}@pos.hijabigift.com` },
      update: { name, email: email ?? undefined },
    });
  }

  async printReceipt(orderId: string, cash?: { tenderedCents?: number; changeCents?: number }, actorId?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new BadRequestException('Order not found');
    if (order.status === OrderStatus.PENDING_PAYMENT || order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Print a receipt after the order is paid');
    }
    const prior = await this.prisma.auditLog.findFirst({
      where: { action: 'pos.receipt.print', entity: 'Order', entityId: orderId },
      select: { id: true },
    });
    const duplicate = Boolean(prior);
    const ticket = buildEscPosReceipt({
      id: order.id,
      name: order.name,
      email: order.email,
      createdAt: order.createdAt,
      fulfillment: order.fulfillment,
      shippingCounty: order.shippingCounty,
      paymentMethod: order.paymentMethod,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      shippingCents: order.shippingCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      trackingToken: order.trackingToken,
      vatNumber: process.env.VAT_NUMBER,
      items: order.items,
      tenderedCents: cash?.tenderedCents,
      changeCents: cash?.changeCents,
      duplicateCopy: duplicate,
    });
    const sent = await this.printer.send(ticket.payload);
    if (sent.printed) {
      await writeAudit(this.prisma, {
        actorId,
        action: 'pos.receipt.print',
        entity: 'Order',
        entityId: orderId,
        meta: { duplicate },
      });
    }
    return { printed: sent.printed, preview: ticket.preview, error: sent.error, duplicate };
  }

  async listTillOrders(cashierId: string, allCashiers = false) {
    const sales = await this.prisma.posSale.findMany({
      include: { order: { include: { items: true, refunds: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const scoped = allCashiers ? sales : sales.filter((sale) => this.cashierOwns(sale.raw, cashierId));
    const ids = [
      ...new Set(scoped.map((sale) => this.cashierId(sale.raw)).filter((id): id is string => Boolean(id))),
    ];
    const people = ids.length
      ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
      : [];
    const names = Object.fromEntries(people.map((row) => [row.id, row.name]));
    return scoped.map((sale) => {
      const id = this.cashierId(sale.raw);
      return {
        ...this.serializeTillOrder(sale.order),
        cashierId: id ?? null,
        cashierName: id ? names[id] ?? null : null,
        storeWide: allCashiers,
      };
    });
  }

  async getTillOrder(orderId: string, cashierId: string, allCashiers = false) {
    const sale = await this.ownedSale(orderId, cashierId, allCashiers);
    const id = this.cashierId(sale.raw);
    const cashier = id
      ? await this.prisma.user.findUnique({ where: { id }, select: { name: true } })
      : null;
    return {
      ...this.serializeTillOrder(sale.order),
      cashierId: id ?? null,
      cashierName: cashier?.name ?? null,
    };
  }

  async printTillOrder(orderId: string, cashierId: string, allCashiers = false) {
    await this.ownedSale(orderId, cashierId, allCashiers);
    return this.printReceipt(orderId, undefined, cashierId);
  }

  async emailTillOrder(orderId: string, cashierId: string, email?: string, allCashiers = false) {
    const sale = await this.ownedSale(orderId, cashierId, allCashiers);
    const to = email?.trim() || (this.realEmail(sale.order.email) ? sale.order.email : '');
    if (!to) throw new BadRequestException('Add a customer email to send this receipt');
    const result = await this.mail.sendOrderPaid(
      {
        ...sale.order,
        email: to,
      },
      { to },
    );
    if (result && 'ok' in result && result.ok === false) {
      throw new BadRequestException('Receipt email could not be sent');
    }
    if (result && 'skipped' in result && result.skipped) {
      return { sent: false, skipped: true, email: to };
    }
    return { sent: true, email: to };
  }

  async refundTillOrder(
    orderId: string,
    cashierId: string,
    amountCents: number,
    reason: string,
    allCashiers = false,
  ) {
    await this.ownedSale(orderId, cashierId, allCashiers);
    return this.orders.refund(orderId, amountCents, reason, cashierId);
  }

  private async resolveTillLocation(input: PosSaleInput) {
    if (input.deviceId) {
      const device = await this.prisma.posDevice.findFirst({
        where: { id: input.deviceId, active: true },
        include: { location: true },
      });
      if (!device) throw new BadRequestException('That till device is not active');
      return device.locationId;
    }
    if (input.locationId) {
      const location = await this.prisma.location.findUnique({ where: { id: input.locationId } });
      if (!location) throw new BadRequestException('Unknown till location');
      if (location.type !== LocationType.SHOP) {
        throw new BadRequestException('Till sales use a shop location');
      }
      return location.id;
    }
    const shop = await this.prisma.location.findUnique({ where: { code: SHOP_LOCATION_CODE } });
    if (!shop) throw new BadRequestException('Shop location is not set up');
    return shop.id;
  }

  private realEmail(email: string) {
    return Boolean(email) && email !== TILL_EMAIL && !email.toLowerCase().includes('@pos.hijabigift.com');
  }

  private async ownedSale(orderId: string, cashierId: string, allCashiers = false) {
    const sale = await this.prisma.posSale.findUnique({
      where: { orderId },
      include: {
        order: { include: { items: true, address: true, promo: { select: { code: true } }, shipments: true, refunds: true } },
      },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    if (!allCashiers && !this.cashierOwns(sale.raw, cashierId)) throw new ForbiddenException();
    return sale;
  }

  private cashierId(raw: unknown) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const id = (raw as { cashierId?: unknown }).cashierId;
    return typeof id === 'string' && id ? id : undefined;
  }

  private cashierOwns(raw: unknown, cashierId: string) {
    const tagged = this.cashierId(raw);
    return !tagged || tagged === cashierId;
  }

  private serializeTillOrder(order: {
    id: string;
    createdAt: Date;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    channel: string;
    fulfillment: string;
    paymentMethod: string;
    shippingCounty: string | null;
    subtotalCents: number;
    discountCents: number;
    shippingCents: number;
    taxCents: number;
    totalCents: number;
    items: {
      title: string;
      sku: string;
      size: string;
      color: string;
      quantity: number;
      unitPriceCents: number;
    }[];
    refunds?: { amountCents: number }[];
  }) {
    const refundedCents = (order.refunds ?? []).reduce((sum, row) => sum + row.amountCents, 0);
    return {
      id: order.id,
      ticket: tillTicketNo(order.id),
      createdAt: order.createdAt,
      name: order.name,
      email: this.realEmail(order.email) ? order.email : null,
      phone: order.phone,
      status: order.status,
      channel: order.channel,
      fulfillment: order.fulfillment,
      paymentMethod: order.paymentMethod,
      shippingCounty: order.shippingCounty,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      shippingCents: order.shippingCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      refundedCents,
      items: order.items,
    };
  }
}
