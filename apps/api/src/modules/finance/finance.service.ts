import { BadRequestException, Inject, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { OrderStatus, Prisma } from '../../../generated/prisma';
import { isVatRegistered } from '@hijabigift/config';
import type { ExpenseCreateInput, ExpensePatchInput, ShipmentCostInput, VariantCostInput } from '@hijabigift/validation';
import { PrismaService } from '../../prisma/prisma.service';
import { writeAudit } from '../../common/audit';
import { paidCreatedAt } from '../admin/analytics-where';
import { BUILT_IN_EXPENSE_CATEGORIES } from './expense-categories';
import { buildProfitReport, type ProfitExpense, type ProfitLine } from './profit';
import { allocateCents, landedCostCents, marginAdvice, promoUnitPriceCents, unitShareCents } from './landed-cost';

function dayBounds(from?: string, to?: string) {
  const range: Prisma.DateTimeFilter = {};
  if (from) {
    const start = new Date(`${from}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) throw new BadRequestException('from must be a date');
    range.gte = start;
  }
  if (to) {
    const end = new Date(`${to}T00:00:00.000Z`);
    if (Number.isNaN(end.getTime())) throw new BadRequestException('to must be a date');
    range.lte = end;
  }
  return range;
}

function parseDay(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new BadRequestException('Use a date like 2026-12-01.');
  return date;
}

function toLine(item: {
  sku: string;
  quantity: number;
  unitCostCents: number | null;
  variant: { costCents: number; costReviewedAt: Date | null };
}): ProfitLine {
  return {
    sku: item.sku,
    quantity: item.quantity,
    unitCostCents: item.unitCostCents,
    currentCostCents: item.variant.costCents,
    currentCostReviewed: Boolean(item.variant.costReviewedAt),
  };
}

@Injectable()
export class FinanceService implements OnModuleInit {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureCategories();
  }

  async ensureCategories() {
    for (const row of BUILT_IN_EXPENSE_CATEGORIES) {
      await this.prisma.expenseCategory.upsert({
        where: { slug: row.slug },
        create: row,
        update: { name: row.name, layer: row.layer, sortOrder: row.sortOrder, builtIn: true },
      });
    }
  }

  async categories() {
    await this.ensureCategories();
    return this.prisma.expenseCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async listExpenses(from?: string, to?: string) {
    const range = dayBounds(from, to);
    return this.prisma.expense.findMany({
      where: {
        voidedAt: null,
        ...(Object.keys(range).length ? { incurredOn: range } : {}),
      },
      include: { category: true },
      orderBy: [{ incurredOn: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
  }

  async createExpense(dto: ExpenseCreateInput, actorId: string) {
    const category = await this.prisma.expenseCategory.findUnique({ where: { id: dto.categoryId } });
    if (!category) throw new BadRequestException('Choose an expense category.');
    this.assertSpread(category.layer, dto.spreadMonths ?? null);
    const expense = await this.prisma.expense.create({
      data: {
        incurredOn: parseDay(dto.incurredOn),
        categoryId: category.id,
        payee: dto.payee,
        amountCents: dto.amountCents,
        vatCents: dto.vatCents ?? 0,
        vatTreatment: dto.vatTreatment ?? 'IN_COST',
        spreadMonths: category.layer === 'CAPITAL' ? dto.spreadMonths ?? null : null,
        note: dto.note ?? null,
        createdById: actorId,
      },
      include: { category: true },
    });
    await writeAudit(this.prisma, {
      actorId,
      action: 'expense.create',
      entity: 'Expense',
      entityId: expense.id,
      meta: { amountCents: expense.amountCents, category: category.slug },
    });
    return expense;
  }

  async patchExpense(id: string, dto: ExpensePatchInput, actorId: string) {
    const existing = await this.prisma.expense.findUnique({ where: { id }, include: { category: true } });
    if (!existing || existing.voidedAt) throw new NotFoundException('Expense not found');
    const category = dto.categoryId
      ? await this.prisma.expenseCategory.findUnique({ where: { id: dto.categoryId } })
      : existing.category;
    if (!category) throw new BadRequestException('Choose an expense category.');
    const amountCents = dto.amountCents ?? existing.amountCents;
    const vatCents = dto.vatCents ?? existing.vatCents;
    if (vatCents > amountCents) throw new BadRequestException('VAT cannot be more than the amount.');
    const spreadMonths =
      category.layer === 'CAPITAL'
        ? dto.spreadMonths === undefined
          ? existing.spreadMonths
          : dto.spreadMonths
        : null;
    this.assertSpread(category.layer, spreadMonths);
    const expense = await this.prisma.expense.update({
      where: { id },
      data: {
        incurredOn: dto.incurredOn ? parseDay(dto.incurredOn) : undefined,
        categoryId: category.id,
        payee: dto.payee,
        amountCents: dto.amountCents,
        vatCents: dto.vatCents,
        vatTreatment: dto.vatTreatment,
        spreadMonths,
        note: dto.note === undefined ? undefined : dto.note,
      },
      include: { category: true },
    });
    await writeAudit(this.prisma, {
      actorId,
      action: 'expense.update',
      entity: 'Expense',
      entityId: expense.id,
      meta: { amountCents: expense.amountCents, category: category.slug },
    });
    return expense;
  }

  async voidExpense(id: string, actorId: string) {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing || existing.voidedAt) throw new NotFoundException('Expense not found');
    const expense = await this.prisma.expense.update({
      where: { id },
      data: { voidedAt: new Date() },
    });
    await writeAudit(this.prisma, {
      actorId,
      action: 'expense.void',
      entity: 'Expense',
      entityId: expense.id,
    });
    return { id: expense.id, voided: true };
  }

  async profit(from?: string, to?: string) {
    const paidWhere = paidCreatedAt(from, to);
    const refundRange = this.refundWhere(from, to);
    const [orders, refunds, expenses] = await Promise.all([
      this.prisma.order.findMany({
        where: paidWhere,
        select: {
          id: true,
          status: true,
          createdAt: true,
          subtotalCents: true,
          discountCents: true,
          shippingCents: true,
          items: {
            select: {
              sku: true,
              quantity: true,
              unitCostCents: true,
              variant: { select: { costCents: true, costReviewedAt: true } },
            },
          },
        },
      }),
      this.prisma.refund.findMany({
        where: refundRange,
        select: {
          orderId: true,
          amountCents: true,
          order: {
            select: {
              status: true,
              createdAt: true,
              subtotalCents: true,
              discountCents: true,
              shippingCents: true,
              items: {
                select: {
                  sku: true,
                  quantity: true,
                  unitCostCents: true,
                  variant: { select: { costCents: true, costReviewedAt: true } },
                },
              },
            },
          },
        },
      }),
      this.expensesForProfit(from, to),
    ]);

    const report = buildProfitReport({
      from,
      to,
      orders: orders.map((order) => ({
        ...order,
        items: order.items.map(toLine),
      })),
      refunds: refunds.map((refund) => ({
        orderId: refund.orderId,
        amountCents: refund.amountCents,
        orderStatus: refund.order.status,
        orderCreatedAt: refund.order.createdAt,
        goodsCents: refund.order.subtotalCents - refund.order.discountCents,
        shippingCents: refund.order.shippingCents,
        items: refund.order.items.map(toLine),
      })),
      expenses,
    });

    return {
      ...report,
      from: from ?? null,
      to: to ?? null,
      vatRegistered: isVatRegistered(),
    };
  }

  private refundWhere(from?: string, to?: string): Prisma.RefundWhereInput {
    const range: Prisma.DateTimeFilter = {};
    if (from) {
      const start = new Date(from);
      if (Number.isNaN(start.getTime())) throw new BadRequestException('from must be a date');
      range.gte = start;
    }
    if (to) {
      const end = new Date(to);
      if (Number.isNaN(end.getTime())) throw new BadRequestException('to must be a date');
      end.setHours(23, 59, 59, 999);
      range.lte = end;
    }
    return {
      order: { status: { notIn: [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED] } },
      ...(Object.keys(range).length ? { createdAt: range } : {}),
    };
  }

  private async expensesForProfit(from?: string, to?: string): Promise<ProfitExpense[]> {
    const range = dayBounds(from, to);
    const rows = await this.prisma.expense.findMany({
      where: {
        voidedAt: null,
        OR: [
          { category: { layer: { not: 'CAPITAL' } }, ...(Object.keys(range).length ? { incurredOn: range } : {}) },
          { category: { layer: 'CAPITAL' } },
        ],
      },
      include: { category: true },
    });
    return rows.map((row) => ({
      incurredOn: row.incurredOn,
      amountCents: row.amountCents,
      vatCents: row.vatCents,
      vatTreatment: row.vatTreatment,
      spreadMonths: row.spreadMonths,
      layer: row.category.layer,
      voidedAt: row.voidedAt,
    }));
  }

  private assertSpread(layer: string, spreadMonths: number | null) {
    if (layer !== 'CAPITAL' && spreadMonths) {
      throw new BadRequestException('Only equipment can be spread across months.');
    }
  }

  async listCosts() {
    const variants = await this.prisma.productVariant.findMany({
      where: { product: { published: true }, active: true },
      include: { product: { select: { title: true } } },
      orderBy: [{ product: { title: 'asc' } }, { sku: 'asc' }],
    });
    const rows = [];
    for (const variant of variants) {
      rows.push(await this.costRow(variant.id));
    }
    return rows;
  }

  async saveVariantCost(variantId: string, dto: VariantCostInput, actorId: string) {
    const variant = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new NotFoundException('SKU not found');
    await this.prisma.productVariant.update({
      where: { id: variantId },
      data: {
        supplierCostCents: dto.supplierCostCents > 0 ? dto.supplierCostCents : null,
        packagingCents: dto.packagingCents,
        labelCents: dto.labelCents,
        costReviewedAt: dto.reviewed ? new Date() : null,
      },
    });
    await this.refreshVariantCost(variantId);
    await writeAudit(this.prisma, {
      actorId,
      action: 'finance.cost.update',
      entity: 'ProductVariant',
      entityId: variantId,
      meta: { supplierCostCents: dto.supplierCostCents, reviewed: dto.reviewed },
    });
    return this.costRow(variantId);
  }

  async listShipments() {
    const rows = await this.prisma.inboundShipment.findMany({
      include: {
        purchaseOrder: {
          select: {
            monthBucket: true,
            supplier: { select: { name: true } },
            lines: { select: { quantity: true, receivedQty: true, unitCostCents: true, variant: { select: { sku: true } } } },
          },
        },
        allocations: true,
      },
      orderBy: { shippedAt: 'desc' },
      take: 100,
    });
    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      tracking: row.tracking,
      supplier: row.purchaseOrder.supplier.name,
      monthBucket: row.purchaseOrder.monthBucket,
      receivedUnits: row.purchaseOrder.lines.reduce((sum, line) => sum + line.receivedQty, 0),
      freightCents: row.freightCents,
      dutyCents: row.dutyCents,
      clearanceCents: row.clearanceCents,
      importVatCents: row.importVatCents,
      importVatTreatment: row.importVatTreatment,
      allocationBasis: row.allocationBasis,
      costsSavedAt: row.costsSavedAt,
      allocatedAt: row.allocatedAt,
      lines: row.purchaseOrder.lines.map((line) => ({
        sku: line.variant.sku,
        quantity: line.quantity,
        receivedQty: line.receivedQty,
      })),
    }));
  }

  async saveShipmentCosts(id: string, dto: ShipmentCostInput, actorId: string) {
    const shipment = await this.prisma.inboundShipment.findUnique({ where: { id } });
    if (!shipment) throw new NotFoundException('Shipment not found');
    await this.prisma.inboundShipment.update({
      where: { id },
      data: {
        freightCents: dto.freightCents,
        dutyCents: dto.dutyCents,
        clearanceCents: dto.clearanceCents,
        importVatCents: dto.importVatCents,
        importVatTreatment: dto.importVatTreatment,
        allocationBasis: dto.allocationBasis,
        costsSavedAt: new Date(),
      },
    });
    await this.allocateShipment(id);
    await writeAudit(this.prisma, {
      actorId,
      action: 'finance.shipment.costs',
      entity: 'InboundShipment',
      entityId: id,
      meta: dto,
    });
    return this.listShipments().then((rows) => rows.find((row) => row.id === id));
  }

  async allocateShipment(shipmentId: string) {
    const shipment = await this.prisma.inboundShipment.findUnique({
      where: { id: shipmentId },
      include: { purchaseOrder: { include: { lines: true } } },
    });
    if (!shipment?.costsSavedAt) return;
    const grouped = new Map<string, { variantId: string; quantity: number; value: number }>();
    for (const line of shipment.purchaseOrder.lines) {
      if (line.receivedQty <= 0) continue;
      const current = grouped.get(line.variantId) ?? { variantId: line.variantId, quantity: 0, value: 0 };
      current.quantity += line.receivedQty;
      current.value += line.receivedQty * line.unitCostCents;
      grouped.set(line.variantId, current);
    }
    const received = [...grouped.values()];
    const previous = await this.prisma.shipmentAllocation.findMany({ where: { shipmentId } });
    const quantityWeights = received.map((line) => line.quantity);
    const valueWeights = received.map((line) => line.value);
    const weights =
      shipment.allocationBasis === 'VALUE' && valueWeights.some((weight) => weight > 0) ? valueWeights : quantityWeights;
    await this.prisma.$transaction(async (tx) => {
      await tx.shipmentAllocation.deleteMany({ where: { shipmentId } });
      if (received.length) {
        const freight = allocateCents(shipment.freightCents ?? 0, weights);
        const duty = allocateCents(shipment.dutyCents ?? 0, weights);
        const clearance = allocateCents(shipment.clearanceCents ?? 0, weights);
        const vatShare =
          shipment.importVatTreatment === 'RECLAIMABLE'
            ? received.map(() => 0)
            : allocateCents(shipment.importVatCents ?? 0, weights);
        await tx.shipmentAllocation.createMany({
          data: received.map((line, index) => ({
            shipmentId,
            variantId: line.variantId,
            quantity: line.quantity,
            freightShareCents: freight[index] ?? 0,
            dutyShareCents: duty[index] ?? 0,
            clearanceShareCents: clearance[index] ?? 0,
            importVatShareCents: vatShare[index] ?? 0,
          })),
        });
        await tx.inboundShipment.update({
          where: { id: shipmentId },
          data: { allocatedAt: new Date() },
        });
      } else {
        await tx.inboundShipment.update({
          where: { id: shipmentId },
          data: { allocatedAt: null },
        });
      }
    });
    const variantIds = [...new Set([...previous.map((row) => row.variantId), ...received.map((line) => line.variantId)])];
    for (const variantId of variantIds) await this.refreshVariantCost(variantId);
  }

  async refreshVariantCost(variantId: string) {
    const row = await this.costRow(variantId);
    if (row.landedCostCents != null) {
      await this.prisma.productVariant.update({
        where: { id: variantId },
        data: {
          costCents: row.landedCostCents,
          freightShareCents: row.freightShareCents,
          dutyShareCents: row.dutyShareCents,
          clearanceShareCents: row.clearanceShareCents,
          importVatShareCents: row.importVatShareCents,
        },
      });
    } else {
      await this.prisma.productVariant.update({
        where: { id: variantId },
        data: {
          freightShareCents: row.freightShareCents,
          dutyShareCents: row.dutyShareCents,
          clearanceShareCents: row.clearanceShareCents,
          importVatShareCents: row.importVatShareCents,
        },
      });
    }
    return row;
  }

  async couponRisk(type: 'PERCENT' | 'FIXED', value: number) {
    const costs = await this.listCosts();
    const hits = costs
      .filter((row) => row.landedCostCents != null)
      .map((row) => {
        const after = promoUnitPriceCents(row.priceCents, type, value, row.priceCents);
        return { sku: row.sku, title: row.title, priceCents: row.priceCents, afterCents: after, landedCostCents: row.landedCostCents };
      })
      .filter((row) => row.landedCostCents != null && row.afterCents < row.landedCostCents);
    return {
      blocking: false,
      incomplete: costs.filter((row) => !row.complete).length,
      hits,
    };
  }

  async readiness() {
    const costs = await this.listCosts();
    const incomplete = costs.filter((row) => !row.complete);
    return {
      liveSkus: costs.length,
      incompleteSkus: incomplete.length,
      checkoutBlocked: false,
      readyForCheckoutFloor: incomplete.length === 0 && costs.length > 0,
    };
  }

  private async costRow(variantId: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: { select: { title: true, published: true } },
        allocations: { include: { shipment: { select: { importVatTreatment: true } } } },
        poLines: { include: { purchaseOrder: { include: { shipments: true } } } },
      },
    });
    if (!variant) throw new NotFoundException('SKU not found');
    const allocatedQty = variant.allocations.reduce((sum, row) => sum + row.quantity, 0);
    const freightShareCents = unitShareCents(
      variant.allocations.reduce((sum, row) => sum + row.freightShareCents, 0),
      allocatedQty,
    );
    const dutyShareCents = unitShareCents(
      variant.allocations.reduce((sum, row) => sum + row.dutyShareCents, 0),
      allocatedQty,
    );
    const clearanceShareCents = unitShareCents(
      variant.allocations.reduce((sum, row) => sum + row.clearanceShareCents, 0),
      allocatedQty,
    );
    const importVatShareCents = unitShareCents(
      variant.allocations
        .filter((row) => row.shipment.importVatTreatment === 'IN_COST')
        .reduce((sum, row) => sum + row.importVatShareCents, 0),
      allocatedQty,
    );
    const vatTreatment = variant.allocations.some((row) => row.shipment.importVatTreatment === 'REVIEW')
      ? 'REVIEW'
      : 'IN_COST';
    const openShipmentCosts = variant.poLines.some(
      (line) =>
        line.receivedQty > 0 &&
        line.purchaseOrder.shipments.some((shipment) => !shipment.costsSavedAt),
    );
    const landed = landedCostCents({
      supplierCostCents: variant.supplierCostCents,
      packagingCents: variant.packagingCents,
      labelCents: variant.labelCents,
      freightShareCents,
      dutyShareCents,
      clearanceShareCents,
      importVatShareCents,
      importVatTreatment: vatTreatment,
      costReviewedAt: variant.costReviewedAt,
      openShipmentCosts,
    });
    const advice = marginAdvice(variant.priceCents, landed.cents);
    return {
      variantId: variant.id,
      sku: variant.sku,
      title: variant.product.title,
      priceCents: variant.priceCents,
      supplierCostCents: variant.supplierCostCents,
      packagingCents: variant.packagingCents,
      labelCents: variant.labelCents,
      freightShareCents,
      dutyShareCents,
      clearanceShareCents,
      importVatShareCents,
      landedCostCents: landed.cents,
      missing: landed.missing,
      complete: landed.complete,
      reviewed: Boolean(variant.costReviewedAt),
      marginCents: advice.marginCents,
      maxSafeDiscountCents: advice.maxSafeDiscountCents,
    };
  }
}
