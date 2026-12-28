export function validateConfiguration(config: Record<string, unknown>): Record<string, unknown> {
  for (const key of ['DATABASE_URL']) {
    if (!config[key]) throw new Error(`${key} is required`);
  }

  if (config.NODE_ENV === 'production' && config.OPENAPI_ENABLED !== 'false') {
    throw new Error('OPENAPI_ENABLED=false is required in production');
  }

  if (config.MMC_SMTP_ENABLED === 'true') {
    for (const key of ['MMC_SMTP_HOST', 'MMC_SMTP_USER', 'MMC_SMTP_PASSWORD', 'MMC_SMTP_FROM']) {
      if (!config[key]) throw new Error(`${key} is required when SMTP is enabled`);
    }

    if (config.NODE_ENV === 'production' && !config.MMC_PUBLIC_APP_URL) {
      throw new Error('MMC_PUBLIC_APP_URL is required when SMTP is enabled in production');
    }
  }

  if (config.MMC_WHATSAPP_ENABLED === 'true') {
    for (const key of ['MMC_WHATSAPP_ACCESS_TOKEN', 'MMC_WHATSAPP_PHONE_NUMBER_ID', 'MMC_WHATSAPP_API_BASE_URL']) {
      if (!config[key]) throw new Error(`${key} is required when WhatsApp is enabled`);
    }
  }

  return config;
}
