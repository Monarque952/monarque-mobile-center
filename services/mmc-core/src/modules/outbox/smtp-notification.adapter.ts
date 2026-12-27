import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type TransportOptions, type Transporter } from 'nodemailer';
import type { NotificationChannelAdapter, NotificationDeliveryResult, NotificationMessage } from './notification-channel.types.js';

type SmtpTransport = Pick<Transporter, 'sendMail'>;
type SmtpTransportFactory = (options: TransportOptions) => SmtpTransport;
export const SMTP_TRANSPORT_FACTORY = 'MMC_SMTP_TRANSPORT_FACTORY';

@Injectable()
export class SmtpNotificationAdapter implements NotificationChannelAdapter {
  readonly channel = 'EMAIL' as const;
  private readonly transport: SmtpTransport;
  private readonly host: string | undefined;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(SMTP_TRANSPORT_FACTORY) transportFactory: SmtpTransportFactory,
  ) {
    const host = this.config.get<string>('MMC_SMTP_HOST');
    this.host = host;
    const port = Number(this.config.get<string>('MMC_SMTP_PORT') ?? 587);
    const secure = this.config.get<string>('MMC_SMTP_SECURE') === 'true';
    const user = this.config.get<string>('MMC_SMTP_USER');
    const pass = this.config.get<string>('MMC_SMTP_PASSWORD');
    this.transport = transportFactory({
      host: host ?? 'localhost',
      port: Number.isFinite(port) ? port : 587,
      secure,
      requireTLS: this.config.get<string>('MMC_SMTP_REQUIRE_TLS') !== 'false',
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async send(message: NotificationMessage): Promise<NotificationDeliveryResult> {
    if (this.config.get<string>('MMC_SMTP_ENABLED') !== 'true') throw new Error('SMTP notification channel is disabled');
    if (!this.host) throw new Error('MMC_SMTP_HOST is required when SMTP is enabled');
    if (!message.recipientEmail) throw new Error('Recipient has no email address');
    const from = this.config.get<string>('MMC_SMTP_FROM');
    if (!from) throw new Error('MMC_SMTP_FROM is required when SMTP is enabled');
    const result = await this.transport.sendMail({
      from,
      to: message.recipientEmail,
      subject: message.emailSubject,
      text: message.emailBody,
      messageId: `<mmc-${message.eventId}@${this.config.get<string>('MMC_SMTP_MESSAGE_ID_DOMAIN') ?? 'mmc.local'}>`,
    });
    return result.messageId ? { providerMessageId: result.messageId } : {};
  }
}
