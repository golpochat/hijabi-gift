import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, OptionalJwtGuard, PermissionsGuard, RequirePermissions, ShopperGuard } from '../../common/auth';
import { OrdersService } from './orders.service';
import { CommerceService } from '../commerce/commerce.service';
import {
  checkoutQuoteSchema,
  checkoutSchema,
  orderLookupSchema,
  returnRequestSchema,
  staffReturnLookupSchema,
  staffReturnStartSchema,
} from '@hijabigift/validation';
import { SalesChannel } from '@prisma/client';

@Controller()
export class OrdersController {
  constructor(
    @Inject(OrdersService) private readonly orders: OrdersService,
    @Inject(CommerceService) private readonly commerce: CommerceService,
  ) {}

  @Get('checkout/options')
  options() {
    return this.commerce.publicOptions();
  }

  @Post('checkout/quote')
  @UseGuards(OptionalJwtGuard, ShopperGuard)
  quote(@Body() body: unknown, @CurrentUser() user?: { sub: string }) {
    const dto = checkoutQuoteSchema.parse(body);
    return this.commerce.quote(dto, user?.sub);
  }

  @Post('checkout/session')
  @UseGuards(OptionalJwtGuard, ShopperGuard)
  checkout(@Body() body: unknown, @CurrentUser() user?: { sub: string }) {
    const dto = checkoutSchema.parse(body);
    const channel = dto.channel === 'MOBILE' ? SalesChannel.MOBILE : SalesChannel.WEB;
    return this.orders.checkout(dto, user?.sub, channel);
  }

  @Get('orders/:id/track')
  track(@Param('id') id: string, @Query('token') token?: string) {
    return this.orders.track(id, token);
  }

  @Post('orders/lookup')
  lookup(@Body() body: unknown) {
    const dto = orderLookupSchema.parse(body);
    return this.orders.lookup(dto.email, dto.ticket);
  }

  @Post('returns')
  @UseGuards(OptionalJwtGuard, ShopperGuard)
  returns(@Body() body: unknown, @CurrentUser() user?: { sub: string }) {
    const dto = returnRequestSchema.parse(body);
    return this.orders.requestReturn(user?.sub, dto);
  }

  @Get('staff/returns/lookup')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('orders.read')
  staffReturnLookup(@Query('q') q?: string) {
    const dto = staffReturnLookupSchema.parse({ q: q ?? '' });
    return this.orders.lookupStaffReturn(dto.q);
  }

  @Post('staff/returns')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('orders.pack')
  staffReturnStart(@Body() body: unknown, @CurrentUser() user: { sub: string }) {
    const dto = staffReturnStartSchema.parse(body);
    return this.orders.requestReturn(user.sub, dto, { staff: true });
  }

  @Post('staff/orders/:id/collect')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('orders.pack')
  staffCollectTillSale(@Param('id') id: string, @CurrentUser() user: { sub: string }) {
    return this.orders.collectPosHandover(id, user.sub);
  }
}
