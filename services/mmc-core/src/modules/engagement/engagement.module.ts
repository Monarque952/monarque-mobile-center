import { Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { OutboxModule } from '../outbox/outbox.module.js';
import { EngagementController } from './engagement.controller.js';
import { EngagementStaffController } from './engagement-staff.controller.js';
import { EngagementService } from './engagement.service.js';

@Module({
  imports: [SecurityModule, OutboxModule],
  controllers: [EngagementController, EngagementStaffController],
  providers: [EngagementService],
})
export class EngagementModule {}
