import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { NotificationController } from './outbox.controller.js';
import { OutboxAdminController } from './outbox-admin.controller.js';
import { NotificationService } from './notification.service.js';
import { OutboxService } from './outbox.service.js';
import { OutboxWorker } from './outbox.worker.js';

@Module({
  imports: [SecurityModule],
  controllers: [NotificationController, OutboxAdminController],
  providers: [NotificationService, OutboxService, OutboxWorker],
  exports: [NotificationService, OutboxService, OutboxWorker],
})
export class OutboxModule {}
