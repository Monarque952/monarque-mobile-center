import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { QuoteController } from './quote.controller.js';
import { QuoteService } from './quote.service.js';
import { QuoteStaffController } from './quote-staff.controller.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [QuoteController, QuoteStaffController],
  providers: [QuoteService],
})
export class QuoteModule {}
