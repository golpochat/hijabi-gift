import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, PermissionsGuard, RequirePermissions } from '../../common/auth';
import { StockService } from './stock.service';
import { inventoryAdjustSchema, inventoryBinSchema, stockMovementQuerySchema, stockTransferSchema, stocktakeSchema } from '@hijabigift/validation';
import { StockMovementType } from '../../../generated/prisma';

@Controller('stock')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class StockController {
  constructor(@Inject(StockService) private readonly stock: StockService) {}

  @Get('suggestions')
  @RequirePermissions('inventory.read')
  suggestions() {
    return this.stock.restockSuggestions();
  }

  @Get('movements')
  @RequirePermissions('inventory.read')
  movements(@Query() query: Record<string, string | undefined>) {
    const dto = stockMovementQuerySchema.parse(query);
    return this.stock.listMovements({
      sku: dto.sku,
      type: dto.type as StockMovementType | undefined,
      locationId: dto.locationId,
      cursor: dto.cursor,
      limit: dto.limit,
      changes: Boolean(dto.changes),
    });
  }

  @Post('adjust')
  @RequirePermissions('inventory.adjust')
  adjust(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    const dto = inventoryAdjustSchema.parse(body);
    return this.stock.adjust({ ...dto, actorId: user.sub });
  }

  @Post('transfer')
  @RequirePermissions('inventory.adjust')
  transfer(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    const dto = stockTransferSchema.parse(body);
    return this.stock.transfer({ ...dto, actorId: user.sub });
  }

  @Post('bin')
  @RequirePermissions('inventory.adjust')
  setBin(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    const dto = inventoryBinSchema.parse(body);
    return this.stock.setBin({ ...dto, actorId: user.sub });
  }

  @Post('stocktake')
  @RequirePermissions('inventory.adjust')
  stocktake(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    const dto = stocktakeSchema.parse(body);
    return this.stock.stocktake({ ...dto, actorId: user.sub });
  }
}
