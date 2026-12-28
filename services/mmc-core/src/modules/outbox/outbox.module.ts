import { forwardRef, Module } from '@nestjs/common';
import { SecurityModule } from '../security/security.module.js';
import { NotificationController } from './outbox.controller.js';
import { OutboxAdminController } from './outbox-admin.controller.js';
import { NotificationService } from './notification.service.js';
import { OutboxService } from './outbox.service.js';
import { OutboxWorker } from './outbox.worker.js';
import { SmtpNotificationAdapter } from './smtp-notification.adapter.js';
import { SMTP_TRANSPORT_FACTORY } from './smtp-notification.adapter.js';
import nodemailer from 'nodemailer';
import { WhatsAppBusinessAdapter } from './whatsapp-business.adapter.js';

@Module({
  imports: [forwardRef(() => SecurityModule)],
  controllers: [NotificationController, OutboxAdminController],
  providers: [
    NotificationService,
    OutboxService,
    OutboxWorker,
    SmtpNotificationAdapter,
    WhatsAppBusinessAdapter,
    { provide: SMTP_TRANSPORT_FACTORY, useFactory: () => (options: Parameters<typeof nodemailer.createTransport>[0]) => nodemailer.createTransport(options) },
  ],
  exports: [NotificationService, OutboxService, OutboxWorker],
})
export class OutboxModule {}
