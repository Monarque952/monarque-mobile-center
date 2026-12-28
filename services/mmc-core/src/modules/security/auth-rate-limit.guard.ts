import { CanActivate, ExecutionContext, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { DistributedRateLimitService, type RateLimitPolicy } from './distributed-rate-limit.service.js';

type RequestWithBody = IncomingMessage & { body?: Record<string, unknown> };

const MINUTE = 60_000;
const POLICIES: Array<{ suffix: string; policy: RateLimitPolicy }> = [
  { suffix: '/login', policy: { limit: 20, windowMs: 5 * MINUTE } },
  { suffix: '/register', policy: { limit: 10, windowMs: 15 * MINUTE } },
  { suffix: '/email-verification/request', policy: { limit: 5, windowMs: 15 * MINUTE } },
  { suffix: '/password-reset/request', policy: { limit: 5, windowMs: 15 * MINUTE } },
  { suffix: '/email-verification/confirm', policy: { limit: 20, windowMs: 15 * MINUTE } },
  { suffix: '/password-reset/confirm', policy: { limit: 20, windowMs: 15 * MINUTE } },
];
const DEFAULT_POLICY: RateLimitPolicy = { limit: 60, windowMs: MINUTE };

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(
    @Inject(DistributedRateLimitService) private readonly limits: DistributedRateLimitService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithBody>();
    const response = context.switchToHttp().getResponse<ServerResponse>();
    const path = (request.url ?? '').split('?')[0] ?? '';
    const policy = POLICIES.find((candidate) => path.endsWith(candidate.suffix))?.policy ?? DEFAULT_POLICY;
    const client = this.clientAddress(request);
    const keys = [`ip:${client}`];
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : undefined;
    if (email) keys.push(`email:${createHash('sha256').update(email).digest('hex')}`);

    for (const dimension of keys) {
      const result = await this.limits.consume(`auth:${path}:${dimension}`, policy);
      response.setHeader('RateLimit-Limit', String(result.limit));
      response.setHeader('RateLimit-Remaining', String(result.remaining));
      if (!result.allowed) {
        response.setHeader('Retry-After', String(result.retryAfterSeconds));
        throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    return true;
  }

  private clientAddress(request: RequestWithBody): string {
    if (this.config.get<string>('MMC_TRUST_PROXY') === 'true') {
      const forwarded = request.headers['x-forwarded-for'];
      const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
      if (first?.trim()) return first.trim();
    }
    return request.socket?.remoteAddress ?? 'unknown';
  }
}
