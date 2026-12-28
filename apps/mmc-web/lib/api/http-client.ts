import { API_CONFIG } from './config';
import {
  ApiClientError,
  type ApiErrorCode,
  type ApiErrorPayload,
  type FieldValidationError,
} from '@/lib/types/openapi-v1';

export interface HttpRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
}

function mapStatusToErrorCode(status: number): ApiErrorCode {
  switch (status) {
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'REVISION_CONFLICT';
    case 422:
      return 'VALIDATION_ERROR';
    default:
      return 'SERVER_ERROR';
  }
}

function defaultMessageForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'Votre session a expiré ou n’est pas authentifiée. Veuillez vous reconnecter.';
    case 403:
      return 'Vous n’avez pas l’autorisation serveur requise pour accéder à cette ressource.';
    case 404:
      return 'La ressource demandée est introuvable ou a été retirée.';
    case 409:
      return 'Un conflit de révision a été détecté. Rechargez les données avant de réessayer.';
    case 422:
      return 'Certaines informations saisies ne respectent pas les règles de validation.';
    default:
      return 'Le serveur rencontre une erreur temporaire. Merci de réessayer.';
  }
}

/**
 * Client HTTP centralisé prêt pour l'intégration REST /v1.
 * Utilise `credentials: 'include'` (cookies HttpOnly gérés par le serveur)
 * afin de ne jamais stocker de token ou mot de passe dans le navigateur.
 */
export async function httpRequest<T>(
  path: string,
  options: HttpRequestOptions = {}
): Promise<T> {
  const { body, idempotencyKey, timeoutMs = API_CONFIG.timeoutMs, headers, ...rest } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const mergedHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
      ...rest,
      credentials: 'include',
      headers: mergedHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      let parsed: Partial<ApiErrorPayload> & { errors?: FieldValidationError[] } = {};
      try {
        parsed = (await response.json()) as Partial<ApiErrorPayload> & {
          errors?: FieldValidationError[];
        };
      } catch {
        // Non-JSON error body
      }

      throw new ApiClientError({
        status: response.status,
        code: parsed.code ?? mapStatusToErrorCode(response.status),
        message: parsed.message ?? defaultMessageForStatus(response.status),
        details: parsed.details,
        fieldErrors: parsed.fieldErrors ?? parsed.errors,
        currentRevision: parsed.currentRevision,
        requestId: parsed.requestId ?? response.headers.get('x-request-id') ?? undefined,
        retryable: response.status >= 500 || response.status === 429,
      });
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError({
        status: 0,
        code: 'NETWORK_TIMEOUT',
        message: 'La connexion est trop lente ou a expiré. Vous pouvez relancer la requête.',
        retryable: true,
      });
    }
    throw new ApiClientError({
      status: 503,
      code: 'SERVER_ERROR',
      message: 'Impossible de joindre le serveur API pour le moment.',
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function httpDownload(path: string): Promise<Blob> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${path}`, {
      credentials: 'include',
      headers: { Accept: '*/*' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new ApiClientError({
        status: response.status,
        code: response.status === 401 ? 'UNAUTHORIZED' : response.status === 403 ? 'FORBIDDEN' : response.status === 404 ? 'NOT_FOUND' : 'SERVER_ERROR',
        message: response.status === 409 ? 'La pièce jointe est encore en quarantaine.' : 'Le téléchargement de la pièce jointe a échoué.',
        retryable: response.status >= 500,
      });
    }
    return response.blob();
  } catch (error) {
    if (error instanceof ApiClientError) throw error;
    throw new ApiClientError({ status: 503, code: 'SERVER_ERROR', message: 'Impossible de télécharger la pièce jointe.', retryable: true });
  } finally {
    clearTimeout(timer);
  }
}
