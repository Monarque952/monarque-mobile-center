import type { NotificationChannel } from '../../platform/database/schema.js';

export type ExternalNotificationChannel = Exclude<NotificationChannel, 'IN_APP'>;

export interface NotificationMessage {
  eventId: string;
  accountId: string;
  templateKey: string;
  objectReference: string;
  recipientEmail?: string;
  recipientPhone?: string;
  emailSubject: string;
  emailBody: string;
  whatsappTemplateName?: string;
  whatsappLanguageCode: string;
  whatsappParameters: string[];
}

export interface NotificationDeliveryResult {
  providerMessageId?: string;
}

export interface NotificationChannelAdapter {
  readonly channel: ExternalNotificationChannel;
  send(message: NotificationMessage): Promise<NotificationDeliveryResult>;
}
