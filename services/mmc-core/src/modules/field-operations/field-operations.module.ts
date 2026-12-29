import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { FieldOperationsController, PublicServiceZonesController } from './field-operations.controller.js';
import { FieldOperationsService } from './field-operations.service.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [PublicServiceZonesController, FieldOperationsController],
  providers: [FieldOperationsService],
})
export class FieldOperationsModule {}
