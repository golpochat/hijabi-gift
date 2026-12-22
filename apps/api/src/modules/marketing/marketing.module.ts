import { Module } from '@nestjs/common';
import { MarketingController } from './marketing.controller';
import { CartModule } from '../cart/cart.module';

@Module({
  imports: [CartModule],
  controllers: [MarketingController],
})
export class MarketingModule {}
