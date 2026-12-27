import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NotificationChannelAdapter, NotificationDeliveryResult, NotificationMessage } from './notification-channel.types.js';

interface WhatsAppResponse {
  messages?: Array<{ id?: string }>;
  error?: { message?: string };
}

export function normalizeWhatsAppPhone(phone: string): string {
  const normalized = phone.replace(/[\s()+-]/g, '');
  if (!/^\d{8,15}$/.test(normalized)) throw new Error('Recipient phone must be an international WhatsApp number');
  return normalized;
}

@Injectable()
export class WhatsAppBusinessAdapter implements NotificationChannelAdapter {
  readonly channel = 'WHATSAPP' as const;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  async send(message: NotificationMessage): Promise<NotificationDeliveryResult> {
    if (this.config.get<string>('MMC_WHATSAPP_ENABLED') !== 'true') throw new Error('WhatsApp notification channel is disabled');
    if (!message.recipientPhone) throw new Error('Recipient has no phone number');
    const token = this.config.get<string>('MMC_WHATSAPP_ACCESS_TOKEN');
    const phoneNumberId = this.config.get<string>('MMC_WHATSAPP_PHONE_NUMBER_ID');
    if (!token || !phoneNumberId) throw new Error('WhatsApp credentials are incomplete');
    if (!message.whatsappTemplateName) throw new Error('WhatsApp template name is required');

    const apiBase = this.config.get<string>('MMC_WHATSAPP_API_BASE_URL');
    if (!apiBase) throw new Error('MMC_WHATSAPP_API_BASE_URL is required when WhatsApp is enabled');
    const allowlist = this.config.get<string>('MMC_WHATSAPP_TEMPLATE_ALLOWLIST')?.split(',').map((name) => name.trim()).filter(Boolean);
    if (allowlist && !allowlist.includes(message.whatsappTemplateName)) throw new Error('WhatsApp template is not in the configured allowlist');
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizeWhatsAppPhone(message.recipientPhone),
        type: 'template',
        template: {
          name: message.whatsappTemplateName,
          language: { code: message.whatsappLanguageCode },
          ...(message.whatsappParameters.length > 0 ? { components: [{ type: 'body', parameters: message.whatsappParameters.map((text) => ({ type: 'text', text })) }] } : {}),
        },
      }),
    });
    const body = await response.json() as WhatsAppResponse;
    if (!response.ok) throw new Error(`WhatsApp API rejected message: ${body.error?.message ?? response.status}`);
    const providerMessageId = body.messages?.[0]?.id;
    return providerMessageId ? { providerMessageId } : {};
  }
}
