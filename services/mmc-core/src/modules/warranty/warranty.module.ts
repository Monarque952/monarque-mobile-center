import { Module } from '@nestjs/common';
import { OutboxModule } from '../outbox/outbox.module.js';
import { SecurityModule } from '../security/security.module.js';
import { WarrantyController } from './warranty.controller.js';
import { WarrantyService } from './warranty.service.js';
import { WarrantyStaffController } from './warranty-staff.controller.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [WarrantyController, WarrantyStaffController],
  providers: [WarrantyService],
})
export class WarrantyModule {}
