import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard, PermissionsGuard, RequirePermissions } from '../../common/auth';
import { ProcurementService } from './procurement.service';

@Controller('staff/procurement')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions('inventory.adjust')
export class StaffReceiveController {
  constructor(@Inject(ProcurementService) private readonly procurement: ProcurementService) {}

  @Get('inbound')
  inbound() {
    return this.procurement.listInbound();
  }

  @Post('shipments/:id/receive')
  receive(@Param('id') id: string, @Body() body: unknown, @CurrentUser() user: { sub: string }) {
    return this.procurement.receiveShipment(id, user.sub, body);
  }
}
