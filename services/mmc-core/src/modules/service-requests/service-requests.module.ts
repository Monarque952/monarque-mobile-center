import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { ServiceCatalogService } from './service-catalog.service.js';
import { ServiceCatalogPublicController, ServiceCatalogStaffController, ServiceRequestsController } from './service-requests.controller.js';
import { ServiceRequestsService } from './service-requests.service.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [ServiceCatalogPublicController, ServiceCatalogStaffController, ServiceRequestsController],
  providers: [ServiceCatalogService, ServiceRequestsService],
})
export class ServiceRequestsModule {}
