import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { ServiceCaseController } from './service-case.controller.js';
import { ServiceCaseService } from './service-case.service.js';
import { ServiceCaseStaffController } from './service-case-staff.controller.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [ServiceCaseController, ServiceCaseStaffController],
  providers: [ServiceCaseService],
})
export class ServiceCaseModule {}
