import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify } from 'jose';

@Injectable()
export class OidcTokenVerifier {
  private jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  async verify(token: string): Promise<{ issuer: string; subject: string }> {
    try {
      const issuer = this.config.getOrThrow<string>('OIDC_ISSUER');
      const jwksUrl = this.config.getOrThrow<string>('OIDC_JWKS_URL');
      const audience = this.config.getOrThrow<string>('OIDC_AUDIENCE');
      this.jwks ??= createRemoteJWKSet(new URL(jwksUrl));
      const result = await jwtVerify(token, this.jwks, { issuer, audience });
      if (typeof result.payload.iss !== 'string' || typeof result.payload.sub !== 'string') throw new Error('OIDC token lacks issuer or subject');
      return { issuer: result.payload.iss, subject: result.payload.sub };
    } catch {
      throw new UnauthorizedException('Invalid bearer token');
    }
  }
}
