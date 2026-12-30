import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { MessagingController } from './messaging.controller.js';
import { MessagingService } from './messaging.service.js';
import { MessagingStaffController } from './messaging-staff.controller.js';
import { PrivateObjectStorageService } from './private-object-storage.service.js';
import { MessagingEventsService } from './messaging-events.service.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [MessagingController, MessagingStaffController],
  providers: [MessagingService, PrivateObjectStorageService, MessagingEventsService],
})
export class MessagingModule {}
