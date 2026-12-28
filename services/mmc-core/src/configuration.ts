import { tmpdir } from 'node:os';
import { isAbsolute, relative, resolve } from 'node:path';

const minimumProductionJsonBodyLimitBytes = 16 * 1024 * 1024;

function parseByteSize(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] ?? 'b').toLowerCase();
  const multiplier = unit === 'gb' ? 1024 ** 3 : unit === 'mb' ? 1024 ** 2 : unit === 'kb' ? 1024 : 1;
  return Number.isFinite(amount) ? amount * multiplier : null;
}

export function validateConfiguration(config: Record<string, unknown>): Record<string, unknown> {
  for (const key of ['DATABASE_URL']) {
    if (!config[key]) throw new Error(`${key} is required`);
  }

  if (config.NODE_ENV === 'production' && config.OPENAPI_ENABLED !== 'false') {
    throw new Error('OPENAPI_ENABLED=false is required in production');
  }

  if (config.NODE_ENV === 'production') {
    if (!config.CORS_ORIGIN) throw new Error('CORS_ORIGIN is required in production');
    if (String(config.CORS_ORIGIN).split(',').some((origin) => origin.trim() === '*')) {
      throw new Error('CORS_ORIGIN cannot contain * when credentials are enabled');
    }
    if (!config.MMC_PUBLIC_APP_URL) throw new Error('MMC_PUBLIC_APP_URL is required in production');
    if (!String(config.MMC_PUBLIC_APP_URL).startsWith('https://')) {
      throw new Error('MMC_PUBLIC_APP_URL must use HTTPS in production');
    }
    if (String(config.CORS_ORIGIN).split(',').some((origin) => !origin.trim().startsWith('https://'))) {
      throw new Error('CORS_ORIGIN must contain only HTTPS origins in production');
    }
    if (config.MMC_RATE_LIMIT_ENABLED === 'false') throw new Error('MMC_RATE_LIMIT_ENABLED cannot be false in production');

    const bodyLimit = parseByteSize(config.HTTP_JSON_BODY_LIMIT ?? '1mb');
    if (bodyLimit === null || bodyLimit < minimumProductionJsonBodyLimitBytes) {
      throw new Error('HTTP_JSON_BODY_LIMIT must be at least 16mb in production');
    }

    const storageRoot = config.PRIVATE_STORAGE_ROOT;
    if (!storageRoot || !isAbsolute(String(storageRoot))) {
      throw new Error('PRIVATE_STORAGE_ROOT must be an absolute persistent path in production');
    }
    const storageRelativeToTemp = relative(resolve(tmpdir()), resolve(String(storageRoot)));
    if (!storageRelativeToTemp || (!storageRelativeToTemp.startsWith('..') && !isAbsolute(storageRelativeToTemp))) {
      throw new Error('PRIVATE_STORAGE_ROOT must not be the operating system temporary directory in production');
    }
  }

  if (config.MMC_SMTP_ENABLED === 'true') {
    for (const key of ['MMC_SMTP_HOST', 'MMC_SMTP_USER', 'MMC_SMTP_PASSWORD', 'MMC_SMTP_FROM']) {
      if (!config[key]) throw new Error(`${key} is required when SMTP is enabled`);
    }

  }

  if (config.MMC_WHATSAPP_ENABLED === 'true') {
    for (const key of ['MMC_WHATSAPP_ACCESS_TOKEN', 'MMC_WHATSAPP_PHONE_NUMBER_ID', 'MMC_WHATSAPP_API_BASE_URL']) {
      if (!config[key]) throw new Error(`${key} is required when WhatsApp is enabled`);
    }
  }

  return config;
}
