import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createServer, type Server } from 'node:http';
import { ConfigService } from '@nestjs/config';
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { OidcTokenVerifier } from '../src/modules/security/oidc-token-verifier.service.js';

describe('OIDC token verification', () => {
  let server: Server;
  let privateKey: CryptoKey;
  let issuer: string;
  let jwksUrl: string;

  before(async () => {
    const keyPair = await generateKeyPair('RS256');
    privateKey = keyPair.privateKey as CryptoKey;
    const publicJwk = await exportJWK(keyPair.publicKey);
    const jwk: JWK = { ...publicJwk, kid: 'mmc-test-key', alg: 'RS256', use: 'sig' };
    server = createServer((_request, response) => {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ keys: [jwk] }));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    issuer = `http://127.0.0.1:${address.port}/issuer`;
    jwksUrl = `http://127.0.0.1:${address.port}/jwks`;
  });

  after(async () => new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  async function token(overrides: { issuer?: string; audience?: string; expiration?: number } = {}): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'RS256', kid: 'mmc-test-key' })
      .setIssuer(overrides.issuer ?? issuer)
      .setSubject('oidc-subject-1')
      .setAudience(overrides.audience ?? 'mmc-api')
      .setIssuedAt()
      .setExpirationTime(overrides.expiration ?? '5 minutes')
      .sign(privateKey);
  }

  function verifier(): OidcTokenVerifier {
    return new OidcTokenVerifier(new ConfigService({ OIDC_ISSUER: issuer, OIDC_JWKS_URL: jwksUrl, OIDC_AUDIENCE: 'mmc-api' }));
  }

  it('accepts a valid signature, issuer, audience and subject', async () => {
    assert.deepEqual(await verifier().verify(await token()), { issuer, subject: 'oidc-subject-1' });
  });

  it('rejects expired, wrong-issuer and wrong-audience tokens', async () => {
    await assert.rejects(verifier().verify(await token({ expiration: Math.floor(Date.now() / 1000) - 1 })));
    await assert.rejects(verifier().verify(await token({ issuer: `${issuer}/wrong` })));
    await assert.rejects(verifier().verify(await token({ audience: 'other-api' })));
  });
});
