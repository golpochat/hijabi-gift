import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Prisma, SalesChannel, StockMovementType } from '../../../generated/prisma';
import { PrismaService } from '../../prisma/prisma.service';
import { availableStock, normalizeBinCode } from '@hijabigift/utils';
import { writeAudit } from '../../common/audit';

export const WAREHOUSE_LOCATION_CODE = 'warehouse';
export const SHOP_LOCATION_CODE = 'dublin_shop';

@Injectable()
export class StockService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  available(onHand: number, reserved: number) {
    return availableStock(onHand, reserved);
  }

  async getLevel(variantId: string, locationId?: string) {
    const location = await this.resolveLocation(locationId);
    return this.prisma.inventoryLevel.findUniqueOrThrow({
      where: { variantId_locationId: { variantId, locationId: location.id } },
    });
  }

  async reserve(params: {
    variantId: string;
    quantity: number;
    channel: SalesChannel;
    refId: string;
    locationId?: string;
  }) {
    if (params.quantity < 1) throw new BadRequestException('Quantity must be positive');
    return this.prisma.$transaction(async (tx) => {
      const location = await this.resolveLocation(params.locationId, tx, params.channel);
      const rows = await tx.$queryRaw<Array<{ id: string; onHand: number; reserved: number }>>`
        UPDATE "InventoryLevel"
        SET reserved = reserved + ${params.quantity}
        WHERE "variantId" = ${params.variantId}
          AND "locationId" = ${location.id}
          AND ("onHand" - reserved) >= ${params.quantity}
        RETURNING id, "onHand", reserved
      `;
      const updated = rows[0];
      if (!updated) {
        const exists = await tx.inventoryLevel.findUnique({
          where: { variantId_locationId: { variantId: params.variantId, locationId: location.id } },
        });
        if (!exists) throw new BadRequestException('SKU not stocked at location');
        throw new BadRequestException(`Insufficient stock for ${params.variantId}`);
      }
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: location.id,
          type: StockMovementType.RESERVE,
          quantity: params.quantity,
          channel: params.channel,
          refId: params.refId,
        },
      });
      return updated;
    });
  }

  async release(params: {
    variantId: string;
    quantity: number;
    channel: SalesChannel;
    refId: string;
    locationId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const location = await this.resolveLocation(params.locationId, tx, params.channel);
      const level = await this.lockLevel(tx, params.variantId, location.id);
      const nextReserved = Math.max(0, level.reserved - params.quantity);
      const updated = await tx.inventoryLevel.update({
        where: { id: level.id },
        data: { reserved: nextReserved },
      });
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: location.id,
          type: StockMovementType.RELEASE,
          quantity: params.quantity,
          channel: params.channel,
          refId: params.refId,
        },
      });
      return updated;
    });
  }

  async commit(
    params: {
      variantId: string;
      quantity: number;
      channel: SalesChannel;
      refId: string;
      locationId?: string;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const run = async (client: Prisma.TransactionClient) => {
      const location = await this.resolveLocation(params.locationId, client, params.channel);
      const level = await this.lockLevel(client, params.variantId, location.id);
      if (level.onHand < params.quantity) {
        throw new BadRequestException('Cannot commit more than on-hand');
      }
      const nextReserved = Math.max(0, level.reserved - params.quantity);
      const updated = await client.inventoryLevel.update({
        where: { id: level.id },
        data: {
          onHand: { decrement: params.quantity },
          reserved: nextReserved,
        },
      });
      await client.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: location.id,
          type: StockMovementType.COMMIT,
          quantity: params.quantity,
          channel: params.channel,
          refId: params.refId,
        },
      });
      await client.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: location.id,
          type: StockMovementType.SALE,
          quantity: params.quantity,
          channel: params.channel,
          refId: params.refId,
        },
      });
      return updated;
    };
    if (tx) return run(tx);
    return this.prisma.$transaction((inner) => run(inner));
  }

  async receive(params: {
    variantId: string;
    quantity: number;
    refId: string;
    locationId?: string;
    channel?: SalesChannel;
    note?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const location = await this.resolveLocation(params.locationId, tx, params.channel);
      const level = await tx.inventoryLevel.upsert({
        where: { variantId_locationId: { variantId: params.variantId, locationId: location.id } },
        create: {
          variantId: params.variantId,
          locationId: location.id,
          onHand: params.quantity,
        },
        update: { onHand: { increment: params.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: location.id,
          type: StockMovementType.RECEIVE,
          quantity: params.quantity,
          refId: params.refId,
          note: params.note,
        },
      });
      return level;
    });
  }

  async adjust(params: {
    variantId: string;
    locationId: string;
    delta: number;
    reason: string;
    actorId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const level = await tx.inventoryLevel.findUniqueOrThrow({
        where: {
          variantId_locationId: { variantId: params.variantId, locationId: params.locationId },
        },
      });
      const next = level.onHand + params.delta;
      if (next < 0) throw new BadRequestException('Adjustment would make on-hand negative');
      const updated = await tx.inventoryLevel.update({
        where: { id: level.id },
        data: { onHand: next },
      });
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: params.locationId,
          type: StockMovementType.ADJUST,
          quantity: params.delta,
          note: params.reason,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: params.actorId,
          action: 'inventory.adjust',
          entity: 'InventoryLevel',
          entityId: updated.id,
          meta: { delta: params.delta, reason: params.reason },
        },
      });
      return updated;
    });
  }

  async transfer(params: {
    variantId: string;
    fromLocationId: string;
    toLocationId: string;
    quantity: number;
    actorId?: string;
  }) {
    if (params.fromLocationId === params.toLocationId) {
      throw new BadRequestException('Locations must differ');
    }
    return this.prisma.$transaction(async (tx) => {
      const from = await this.lockLevel(tx, params.variantId, params.fromLocationId);
      if (this.available(from.onHand, from.reserved) < params.quantity) {
        throw new BadRequestException('Not enough free stock to transfer');
      }
      await tx.inventoryLevel.update({
        where: { id: from.id },
        data: { onHand: { decrement: params.quantity } },
      });
      await tx.inventoryLevel.upsert({
        where: {
          variantId_locationId: { variantId: params.variantId, locationId: params.toLocationId },
        },
        create: {
          variantId: params.variantId,
          locationId: params.toLocationId,
          onHand: params.quantity,
        },
        update: { onHand: { increment: params.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: params.fromLocationId,
          type: StockMovementType.TRANSFER_OUT,
          quantity: params.quantity,
        },
      });
      await tx.stockMovement.create({
        data: {
          variantId: params.variantId,
          locationId: params.toLocationId,
          type: StockMovementType.TRANSFER_IN,
          quantity: params.quantity,
        },
      });
      await writeAudit(tx, {
        actorId: params.actorId,
        action: 'inventory.transfer',
        entity: 'InventoryLevel',
        entityId: from.id,
        meta: { toLocationId: params.toLocationId, quantity: params.quantity },
      });
    });
  }

  async setBin(params: {
    variantId: string;
    locationId: string;
    binCode?: string | null;
    actorId?: string;
  }) {
    const binCode = normalizeBinCode(params.binCode);
    try {
      const updated = await this.prisma.inventoryLevel.update({
        where: {
          variantId_locationId: { variantId: params.variantId, locationId: params.locationId },
        },
        data: { binCode },
      });
      await writeAudit(this.prisma, {
        actorId: params.actorId,
        action: 'inventory.bin',
        entity: 'InventoryLevel',
        entityId: updated.id,
        meta: { binCode },
      });
      return updated;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new BadRequestException('SKU not stocked at location');
      }
      throw err;
    }
  }

  async restockSuggestions() {
    const levels = await this.prisma.inventoryLevel.findMany({
      include: {
        variant: { include: { product: true, poLines: { include: { purchaseOrder: true } } } },
        location: true,
      },
    });
    return levels
      .map((level) => {
        const inbound = level.variant.poLines
          .filter((l) =>
            ['DRAFT', 'ORDERED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED'].includes(
              l.purchaseOrder.status,
            ),
          )
          .reduce((sum, l) => sum + (l.quantity - l.receivedQty), 0);
        const cover = level.onHand + inbound;
        return {
          variantId: level.variantId,
          sku: level.variant.sku,
          title: level.variant.product.title,
          location: level.location.code,
          onHand: level.onHand,
          reserved: level.reserved,
          inbound,
          reorderPoint: level.reorderPoint,
          suggestedQty: Math.max(0, level.reorderPoint * 2 - cover),
          needsRestock: cover < level.reorderPoint,
        };
      })
      .filter((row) => row.needsRestock);
  }

  async listMovements(query: {
    sku?: string;
    type?: StockMovementType;
    locationId?: string;
    cursor?: string;
    limit?: number;
    changes?: boolean;
  }) {
    const limit = query.limit ?? 50;
    const sku = query.sku?.trim();
    const where: Prisma.StockMovementWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.locationId ? { locationId: query.locationId } : {}),
      ...(query.changes && !query.type
        ? { type: { notIn: [StockMovementType.RESERVE, StockMovementType.RELEASE, StockMovementType.COMMIT] } }
        : {}),
      ...(sku
        ? {
            variant: {
              OR: [
                { sku: { equals: sku, mode: 'insensitive' } },
                { barcode: { equals: sku, mode: 'insensitive' } },
                { sku: { contains: sku, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
    };
    const rows = await this.prisma.stockMovement.findMany({
      where,
      include: {
        variant: { select: { sku: true, barcode: true, product: { select: { title: true } } } },
        location: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const next = rows.length > limit ? rows[limit] : undefined;
    const items = (next ? rows.slice(0, limit) : rows).map((row) => ({
      id: row.id,
      type: row.type,
      quantity: row.quantity,
      channel: row.channel,
      refId: row.refId,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
      sku: row.variant.sku,
      barcode: row.variant.barcode,
      title: row.variant.product.title,
      locationId: row.location.id,
      locationCode: row.location.code,
      locationName: row.location.name,
    }));
    return { items, nextCursor: next?.id ?? null };
  }

  async stocktake(params: {
    locationId: string;
    lines: { variantId: string; counted: number }[];
    actorId?: string;
  }) {
    const seen = new Set<string>();
    for (const line of params.lines) {
      if (seen.has(line.variantId)) throw new BadRequestException('Each SKU can be counted once.');
      seen.add(line.variantId);
    }
    return this.prisma.$transaction(async (tx) => {
      const location = await this.resolveLocation(params.locationId, tx);
      const applied: { variantId: string; sku: string; counted: number; previous: number; delta: number }[] = [];
      for (const line of params.lines) {
        const variant = await tx.productVariant.findUnique({
          where: { id: line.variantId },
          select: { sku: true },
        });
        if (!variant) throw new BadRequestException('SKU not found');
        const level = await this.lockLevel(tx, line.variantId, location.id);
        if (line.counted < level.reserved) {
          throw new BadRequestException(
            `${variant.sku} has ${level.reserved} reserved. Count cannot go below reserved stock.`,
          );
        }
        if (line.counted === level.onHand) continue;
        const delta = line.counted - level.onHand;
        const updated = await tx.inventoryLevel.update({
          where: { id: level.id },
          data: { onHand: line.counted },
        });
        await tx.stockMovement.create({
          data: {
            variantId: line.variantId,
            locationId: location.id,
            type: StockMovementType.ADJUST,
            quantity: delta,
            note: `Stocktake ${location.code}: counted ${line.counted}, was ${level.onHand}`,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: params.actorId,
            action: 'inventory.stocktake',
            entity: 'InventoryLevel',
            entityId: updated.id,
            meta: { counted: line.counted, previous: level.onHand, delta, location: location.code },
          },
        });
        applied.push({
          variantId: line.variantId,
          sku: variant.sku,
          counted: line.counted,
          previous: level.onHand,
          delta,
        });
      }
      return { ok: true as const, adjusted: applied.length, unchanged: params.lines.length - applied.length, lines: applied };
    });
  }

  private async lockLevel(tx: Prisma.TransactionClient, variantId: string, locationId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string; onHand: number; reserved: number }>>`
      SELECT id, "onHand", reserved
      FROM "InventoryLevel"
      WHERE "variantId" = ${variantId} AND "locationId" = ${locationId}
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) throw new BadRequestException('SKU not stocked at location');
    return row;
  }

  private async resolveLocation(
    locationId?: string,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
    channel?: SalesChannel,
  ) {
    if (locationId) {
      return tx.location.findUniqueOrThrow({ where: { id: locationId } });
    }
    const code = channel === SalesChannel.POS ? SHOP_LOCATION_CODE : WAREHOUSE_LOCATION_CODE;
    const location = await tx.location.findUnique({ where: { code } });
    if (!location) {
      throw new BadRequestException(
        channel === SalesChannel.POS ? 'Shop location is not set up' : 'Warehouse location is not set up',
      );
    }
    return location;
  }
}
