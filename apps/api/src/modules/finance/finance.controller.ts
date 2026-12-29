import { BadRequestException, Body, Controller, Delete, Get, Header, Inject, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { expenseCreateSchema, expensePatchSchema, shipmentCostSchema, variantCostSchema } from '@hijabigift/validation';
import { CurrentUser, JwtAuthGuard, PermissionsGuard, RequirePermissions, RequireWorkspace } from '../../common/auth';
import { FinanceService } from './finance.service';

@Controller('admin/finance')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequireWorkspace('admin')
export class FinanceController {
  constructor(@Inject(FinanceService) private readonly finance: FinanceService) {}

  @Get('categories')
  @RequirePermissions('finance.read')
  categories() {
    return this.finance.categories();
  }

  @Get('expenses')
  @RequirePermissions('finance.read')
  expenses(@Query('from') from?: string, @Query('to') to?: string) {
    return this.finance.listExpenses(from, to);
  }

  @Post('expenses')
  @RequirePermissions('finance.write')
  create(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    return this.finance.createExpense(expenseCreateSchema.parse(body), user.sub);
  }

  @Patch('expenses/:id')
  @RequirePermissions('finance.write')
  patch(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: { sub: string }) {
    return this.finance.patchExpense(id, expensePatchSchema.parse(body), user.sub);
  }

  @Delete('expenses/:id')
  @RequirePermissions('finance.write')
  remove(@Param('id') id: string, @CurrentUser() user: { sub: string }) {
    return this.finance.voidExpense(id, user.sub);
  }

  @Get('costs')
  @RequirePermissions('finance.read')
  costs() {
    return this.finance.listCosts();
  }

  @Patch('costs/:variantId')
  @RequirePermissions('finance.write')
  saveCost(@Param('variantId') variantId: string, @Body() body: unknown, @CurrentUser() user: { sub: string }) {
    return this.finance.saveVariantCost(variantId, variantCostSchema.parse(body), user.sub);
  }

  @Get('shipments')
  @RequirePermissions('finance.read')
  shipments() {
    return this.finance.listShipments();
  }

  @Patch('shipments/:id')
  @RequirePermissions('finance.write')
  saveShipment(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: { sub: string }) {
    return this.finance.saveShipmentCosts(id, shipmentCostSchema.parse(body), user.sub);
  }

  @Get('coupon-risk')
  @RequirePermissions('finance.read')
  couponRisk(@Query('type') type?: string, @Query('value') value?: string) {
    if (type !== 'PERCENT' && type !== 'FIXED') throw new BadRequestException('Choose PERCENT or FIXED.');
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount < 1) throw new BadRequestException('Enter a coupon value.');
    return this.finance.couponRisk(type, amount);
  }

  @Get('readiness')
  @RequirePermissions('finance.read')
  readiness() {
    return this.finance.readiness();
  }

  @Get('profit')
  @RequirePermissions('finance.read')
  profit(@Query('from') from?: string, @Query('to') to?: string) {
    return this.finance.profit(from, to);
  }

  @Get('profit/export')
  @RequirePermissions('finance.read')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="profit.csv"')
  async exportProfit(@Query('from') from: string | undefined, @Query('to') to: string | undefined, @Res() res: Response) {
    const data = await this.finance.profit(from, to);
    const rows: [string, string][] = [
      ['goodsSalesCents', String(data.goodsSalesCents)],
      ['refundCents', String(data.refundCents)],
      ['refundGoodsCents', String(data.refundGoodsCents)],
      ['refundDeliveryCents', String(data.refundDeliveryCents)],
      ['netSalesCents', String(data.netSalesCents)],
      ['deliveryIncomeCents', String(data.deliveryIncomeCents)],
      ['cogsCents', String(data.cogsCents)],
      ['grossProfitCents', String(data.grossProfitCents)],
      ['fulfilmentCents', String(data.fulfilmentCents)],
      ['contributionCents', String(data.contributionCents)],
      ['operatingCents', String(data.operatingCents)],
      ['capitalChargeCents', String(data.capitalChargeCents)],
      ['capitalPurchaseCents', String(data.capitalPurchaseCents)],
      ['netProfitCents', String(data.netProfitCents)],
      ['complete', data.complete ? 'yes' : 'no'],
      ['missingCostUnits', String(data.missingCostUnits)],
    ];
    res.send(['line,value', ...rows.map((row) => row.join(','))].join('\n'));
  }
}
