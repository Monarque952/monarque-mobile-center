import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { SmtpNotificationAdapter } from '../src/modules/outbox/smtp-notification.adapter.js';
import { normalizeWhatsAppPhone, WhatsAppBusinessAdapter } from '../src/modules/outbox/whatsapp-business.adapter.js';
import type { NotificationMessage } from '../src/modules/outbox/notification-channel.types.js';

const message: NotificationMessage = {
  eventId: 'event-1',
  accountId: 'account-1',
  templateKey: 'case_ready',
  objectReference: 'case-1',
  recipientEmail: 'client@example.test',
  recipientPhone: '+243 812 345 678',
  emailSubject: 'MMC — Dossier prêt',
  emailBody: 'Votre dossier est prêt.',
  whatsappTemplateName: 'case_ready',
  whatsappLanguageCode: 'fr',
  whatsappParameters: ['case-1'],
};

describe('notification channel adapters', () => {
  it('sends email through the configured SMTP transport with a deterministic message id', async () => {
    const sent: unknown[] = [];
    const adapter = new SmtpNotificationAdapter(
      new ConfigService({ MMC_SMTP_ENABLED: 'true', MMC_SMTP_HOST: 'smtp.mmc.test', MMC_SMTP_FROM: 'no-reply@mmc.test', MMC_SMTP_MESSAGE_ID_DOMAIN: 'mmc.test' }),
      () => ({ sendMail: async (options) => { sent.push(options); return { messageId: '<provider-1>' }; } }),
    );
    const result = await adapter.send(message);
    assert.deepEqual(result, { providerMessageId: '<provider-1>' });
    assert.deepEqual(sent[0], {
      from: 'no-reply@mmc.test',
      to: 'client@example.test',
      subject: 'MMC — Dossier prêt',
      text: 'Votre dossier est prêt.',
      messageId: '<mmc-event-1@mmc.test>',
    });
  });

  it('does not silently send email when the channel is disabled', async () => {
    const adapter = new SmtpNotificationAdapter(new ConfigService({}), () => ({ sendMail: async () => ({}) }));
    await assert.rejects(() => adapter.send(message), /SMTP notification channel is disabled/);
  });

  it('normalizes only valid international WhatsApp numbers', () => {
    assert.equal(normalizeWhatsAppPhone('+243 (812) 345-678'), '243812345678');
    assert.throws(() => normalizeWhatsAppPhone('123'), /international WhatsApp number/);
  });

  it('sends an approved WhatsApp template and returns the provider id', async () => {
    const originalFetch = globalThis.fetch;
    let request: { url: string; init?: RequestInit } | undefined;
    globalThis.fetch = async (url, init) => {
      request = init ? { url: String(url), init } : { url: String(url) };
      return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    try {
      const adapter = new WhatsAppBusinessAdapter(new ConfigService({
        MMC_WHATSAPP_ENABLED: 'true',
        MMC_WHATSAPP_ACCESS_TOKEN: 'token-not-real',
        MMC_WHATSAPP_PHONE_NUMBER_ID: 'phone-id',
        MMC_WHATSAPP_API_BASE_URL: 'https://whatsapp.test/v23.0',
      }));
      assert.deepEqual(await adapter.send(message), { providerMessageId: 'wamid.1' });
      assert.equal(request?.url, 'https://whatsapp.test/v23.0/phone-id/messages');
      assert.equal((request?.init?.headers as Record<string, string>).Authorization, 'Bearer token-not-real');
      const body = JSON.parse(String(request?.init?.body)) as { messaging_product: string; to: string; type: string; template: { name: string; language: { code: string } } };
      assert.equal(body.messaging_product, 'whatsapp');
      assert.equal(body.to, '243812345678');
      assert.equal(body.type, 'template');
      assert.equal(body.template.name, 'case_ready');
      assert.equal(body.template.language.code, 'fr');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('surfaces a WhatsApp provider rejection instead of reporting success', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'invalid token' } }), { status: 401 });
    try {
      const adapter = new WhatsAppBusinessAdapter(new ConfigService({
        MMC_WHATSAPP_ENABLED: 'true', MMC_WHATSAPP_ACCESS_TOKEN: 'bad', MMC_WHATSAPP_PHONE_NUMBER_ID: 'phone-id', MMC_WHATSAPP_API_BASE_URL: 'https://whatsapp.test/v23.0',
      }));
      await assert.rejects(() => adapter.send(message), /invalid token/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
