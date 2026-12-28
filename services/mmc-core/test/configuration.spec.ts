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

  it('requires explicit production browser and public URL boundaries', () => {
    const production = { ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'false' };
    assert.throws(() => validateConfiguration(production), /CORS_ORIGIN is required/);
    assert.throws(() => validateConfiguration({ ...production, CORS_ORIGIN: '*' }), /CORS_ORIGIN cannot contain/);
    assert.throws(() => validateConfiguration({ ...production, CORS_ORIGIN: 'https://app.mmc.test' }), /MMC_PUBLIC_APP_URL is required/);
    assert.throws(() => validateConfiguration({ ...production, CORS_ORIGIN: 'https://app.mmc.test', MMC_PUBLIC_APP_URL: 'https://app.mmc.test', MMC_RATE_LIMIT_ENABLED: 'false' }), /MMC_RATE_LIMIT_ENABLED/);
    assert.doesNotThrow(() => validateConfiguration({ ...production, CORS_ORIGIN: 'https://app.mmc.test', MMC_PUBLIC_APP_URL: 'https://app.mmc.test', MMC_RATE_LIMIT_ENABLED: 'true' }));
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
      () => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'false', CORS_ORIGIN: 'https://app.mmc.test', ...smtp }),
      /MMC_PUBLIC_APP_URL is required in production/,
    );
    assert.doesNotThrow(() => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'false', CORS_ORIGIN: 'https://app.mmc.test', MMC_PUBLIC_APP_URL: 'https://app.mmc.test', MMC_RATE_LIMIT_ENABLED: 'true', ...smtp }));
  });

  it('rejects partially configured WhatsApp', () => {
    assert.throws(() => validateConfiguration({ ...valid, MMC_WHATSAPP_ENABLED: 'true' }), /MMC_WHATSAPP_ACCESS_TOKEN/);
  });

  it('accepts disabled channels and non-production OpenAPI', () => {
    assert.deepEqual(validateConfiguration({ ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' }), { ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' });
  });
});
