import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { OrdersModule } from '../orders/orders.module';
import { CommerceModule } from '../commerce/commerce.module';
import { CatalogModule } from '../catalog/catalog.module';
import { FinanceModule } from '../finance/finance.module';

@Module({
  imports: [OrdersModule, CommerceModule, CatalogModule, FinanceModule],
  controllers: [AdminController],
})
export class AdminModule {}
