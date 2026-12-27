import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateConfiguration } from '../src/configuration.js';

const valid = {
  DATABASE_URL: 'postgresql://mmc:mmc@localhost:5432/mmc',
  OIDC_ISSUER: 'https://identity.example.invalid/realms/mmc',
  OIDC_JWKS_URL: 'https://identity.example.invalid/realms/mmc/protocol/openid-connect/certs',
  OIDC_AUDIENCE: 'mmc-api',
};

describe('runtime configuration guard', () => {
  it('rejects production with public OpenAPI enabled', () => {
    assert.throws(() => validateConfiguration({ ...valid, NODE_ENV: 'production', OPENAPI_ENABLED: 'true' }), /OPENAPI_ENABLED=false/);
  });

  it('rejects partially configured SMTP', () => {
    assert.throws(() => validateConfiguration({ ...valid, MMC_SMTP_ENABLED: 'true' }), /MMC_SMTP_HOST/);
  });

  it('rejects partially configured WhatsApp', () => {
    assert.throws(() => validateConfiguration({ ...valid, MMC_WHATSAPP_ENABLED: 'true' }), /MMC_WHATSAPP_ACCESS_TOKEN/);
  });

  it('accepts disabled channels and non-production OpenAPI', () => {
    assert.deepEqual(validateConfiguration({ ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' }), { ...valid, NODE_ENV: 'development', OPENAPI_ENABLED: 'true' });
  });
});
