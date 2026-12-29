import { Module } from '@nestjs/common';
import { ProcurementController } from './procurement.controller';
import { StaffReceiveController } from './staff-receive.controller';
import { ProcurementService } from './procurement.service';
import { InventoryModule } from '../inventory/inventory.module';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [InventoryModule, FinanceModule],
  controllers: [ProcurementController, StaffReceiveController],
  providers: [ProcurementService],
})
export class ProcurementModule {}
