import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../../platform/database/database.service.js';

export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

@Injectable()
export class DistributedRateLimitService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async consume(bucketKey: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
    if (this.config.get<string>('MMC_RATE_LIMIT_ENABLED') === 'false') {
      return { allowed: true, limit: policy.limit, remaining: policy.limit, retryAfterSeconds: 0 };
    }

    const now = new Date();
    const cutoff = new Date(now.getTime() - policy.windowMs);
    const result = await this.database.db.execute(sql`
      INSERT INTO mmc.rate_limit_buckets (bucket_key, window_started_at, hits, updated_at)
      VALUES (${bucketKey}, ${now}, 1, ${now})
      ON CONFLICT (bucket_key) DO UPDATE SET
        hits = CASE
          WHEN rate_limit_buckets.window_started_at < ${cutoff} THEN 1
          ELSE rate_limit_buckets.hits + 1
        END,
        window_started_at = CASE
          WHEN rate_limit_buckets.window_started_at < ${cutoff} THEN ${now}
          ELSE rate_limit_buckets.window_started_at
        END,
        updated_at = ${now}
      RETURNING hits
    `);
    const hits = Number((result.rows[0] as { hits?: number | string } | undefined)?.hits ?? policy.limit + 1);
    return {
      allowed: hits <= policy.limit,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - hits),
      retryAfterSeconds: Math.ceil(policy.windowMs / 1000),
    };
  }
}
