/**
 * Configuration de la couche API — MonarQue Mobile Center.
 * Aucun secret, token ou mot de passe n'est stocké ici ni dans le bundle client.
 */

export const API_CONFIG = {
  baseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, ''),
  useMocksExplicit: process.env.NEXT_PUBLIC_USE_MOCKS,
  timeoutMs: Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? 12000),
} as const;

export function isApiConfigured(): boolean {
  return API_CONFIG.baseUrl.length > 0;
}

export function shouldUseMocks(): boolean {
  // An empty base URL is valid in production: the web app and MMC API share
  // the same origin and Nginx exposes the API below /v1. The explicit false
  // flag must therefore disable mocks even when the base URL is relative or
  // intentionally empty.
  if (API_CONFIG.useMocksExplicit === 'false') {
    return false;
  }
  return true;
}

export function getApiModeLabel(): { mode: 'mock' | 'live'; label: string } {
  if (shouldUseMocks()) {
    return {
      mode: 'mock',
      label: isApiConfigured()
        ? 'Mode démonstration (mocks actifs)'
        : 'Mode démonstration (API /v1 non configurée)',
    };
  }
  return {
    mode: 'live',
    label: API_CONFIG.baseUrl
      ? `API REST /v1 configurée (${API_CONFIG.baseUrl})`
      : 'API REST /v1 configurée sur la même origine',
  };
}
