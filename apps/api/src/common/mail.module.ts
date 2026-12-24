import { Global, Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { PushService } from './push.service';

@Global()
@Module({
  providers: [MailService, PushService],
  exports: [MailService, PushService],
})
export class MailModule {}
