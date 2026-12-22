import { Module } from '@nestjs/common';
import { StockService } from './stock.service';
import { StockController } from './stock.controller';
import { PreorderService } from './preorder.service';

@Module({
  controllers: [StockController],
  providers: [StockService, PreorderService],
  exports: [StockService, PreorderService],
})
export class InventoryModule {}
