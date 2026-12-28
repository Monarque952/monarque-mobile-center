import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateConfiguration } from '../src/configuration.js';

const valid = {
  DATABASE_URL: 'postgresql://mmc:mmc@localhost:5432/mmc',
};

describe('runtime configuration guard', () => {
  it('rejects production with public OpenAPI enabled', () => {
    assert.throws(() => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'true' }), /OPENAPI_ENABLED=false/);
  });

  it('rejects partially configured SMTP', () => {
    assert.throws(() => validateConfiguration({ ...valid, MMC_SMTP_ENABLED: 'true' }), /MMC_SMTP_HOST/);
  });

  it('rejects production SMTP without a public application URL', () => {
    const smtp = {
      MMC_SMTP_ENABLED: 'true',
      MMC_SMTP_HOST: 'smtp.mmc.test',
      MMC_SMTP_USER: 'mailer@mmc.test',
      MMC_SMTP_PASSWORD: 'secret',
      MMC_SMTP_FROM: 'MonarQue Mobile Center <mailer@mmc.test>',
    };

    assert.throws(
      () => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'false', ...smtp }),
      /MMC_PUBLIC_APP_URL is required when SMTP is enabled in production/,
    );
    assert.doesNotThrow(() => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'false', MMC_PUBLIC_APP_URL: 'https://mmc.example', ...smtp }));
  });

  it('rejects partially configured WhatsApp', () => {
    assert.throws(() => validateConfiguration({ ...valid, MMC_WHATSAPP_ENABLED: 'true' }), /MMC_WHATSAPP_ACCESS_TOKEN/);
  });

  it('accepts disabled channels and non-production OpenAPI', () => {
    assert.deepEqual(validateConfiguration({ ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' }), { ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' });
  });
});
