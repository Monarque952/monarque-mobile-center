'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileQuestion,
  GitCompare,
  Lock,
  RefreshCw,
  ServerCrash,
  UserX,
  WifiOff,
} from 'lucide-react';
import { Button, SkeletonLine, SurfaceCard } from './primitives';
import { ApiClientError } from '@/lib/types/openapi-v1';

export function LoadingGrid({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" role="status" aria-live="polite" aria-label="Chargement des données en cours">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SurfaceCard className="space-y-3">
          <SkeletonLine className="h-3.5 w-24" />
          <SkeletonLine className="h-8 w-20" />
          <SkeletonLine className="h-3 w-40" />
        </SurfaceCard>
        <SurfaceCard className="space-y-3">
          <SkeletonLine className="h-3.5 w-28" />
          <SkeletonLine className="h-8 w-16" />
          <SkeletonLine className="h-3 w-36" />
        </SurfaceCard>
        <SurfaceCard className="space-y-3">
          <SkeletonLine className="h-3.5 w-20" />
          <SkeletonLine className="h-8 w-24" />
          <SkeletonLine className="h-3 w-44" />
        </SurfaceCard>
      </div>
      <SurfaceCard className="space-y-4">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 py-2 border-b last:border-b-0 border-[#F2EAF8]">
            <div className="space-y-2 flex-1">
              <SkeletonLine className="h-4 w-56 max-w-full" />
              <SkeletonLine className="h-3 w-80 max-w-full" />
            </div>
            <SkeletonLine className="h-8 w-24 shrink-0" />
          </div>
        ))}
      </SurfaceCard>
    </div>
  );
}

export function EmptyStateView({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <SurfaceCard className="text-center py-12 px-6 flex flex-col items-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F7ECFF] text-[#6D00D9] flex items-center justify-center mb-4">
        {icon ?? <FileQuestion className="w-6 h-6" aria-hidden="true" />}
      </div>
      <h3 className="text-lg font-bold text-[#25005B]">{title}</h3>
      <p className="mt-2 text-sm text-[#5C5170] max-w-md leading-relaxed">{description}</p>
      {actionLabel && actionHref ? (
        <Link href={actionHref} className="mt-6">
          <Button variant="primary">{actionLabel}</Button>
        </Link>
      ) : actionLabel && onAction ? (
        <Button variant="primary" className="mt-6" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </SurfaceCard>
  );
}

export function ApiErrorView({
  error,
  onRetry,
  backHref = '/',
  backLabel = 'Retour au tableau de bord',
}: {
  error: ApiClientError | Error | unknown;
  onRetry?: () => void;
  backHref?: string;
  backLabel?: string;
}) {
  const apiError =
    error instanceof ApiClientError
      ? error
      : new ApiClientError({
          status: 500,
          code: 'SERVER_ERROR',
          message:
            error instanceof Error
              ? error.message
              : 'Une erreur inattendue est survenue.',
          retryable: true,
        });

  const config = (() => {
    switch (apiError.code) {
      case 'UNAUTHORIZED':
        return {
          title: 'Session expirée ou non authentifiée (401)',
          Icon: Lock,
          tint: 'bg-[#F7ECFF] text-[#25005B]',
          primary: (
            <Link href="/login">
              <Button variant="primary">Se reconnecter</Button>
            </Link>
          ),
        };
      case 'FORBIDDEN':
        return {
          title: 'Accès non autorisé (403)',
          Icon: Ban,
          tint: 'bg-[#FFF1F2] text-[#BE123C]',
          primary: (
            <Link href={backHref}>
              <Button variant="outline">{backLabel}</Button>
            </Link>
          ),
        };
      case 'NOT_FOUND':
        return {
          title: 'Ressource introuvable (404)',
          Icon: FileQuestion,
          tint: 'bg-[#F7ECFF] text-[#5C5170]',
          primary: (
            <Link href={backHref}>
              <Button variant="outline">{backLabel}</Button>
            </Link>
          ),
        };
      case 'REVISION_CONFLICT':
        return {
          title: 'Conflit de révision détecté (409)',
          Icon: GitCompare,
          tint: 'bg-[#FFFBEB] text-[#B45309]',
          primary: onRetry ? (
            <Button variant="primary" onClick={onRetry} iconLeft={<RefreshCw className="w-4 h-4" />}>
              Recharger la dernière révision
            </Button>
          ) : null,
        };
      case 'VALIDATION_ERROR':
        return {
          title: 'Validation serveur refusée (422)',
          Icon: AlertTriangle,
          tint: 'bg-[#FFFBEB] text-[#B45309]',
          primary: onRetry ? (
            <Button variant="outline" onClick={onRetry}>
              Vérifier et réessayer
            </Button>
          ) : null,
        };
      case 'ACCOUNT_SUSPENDED':
        return {
          title: 'Compte temporairement suspendu',
          Icon: UserX,
          tint: 'bg-[#FFF1F2] text-[#BE123C]',
          primary: (
            <Link href="/login">
              <Button variant="outline">Écran de session</Button>
            </Link>
          ),
        };
      case 'ACCOUNT_CLOSED':
        return {
          title: 'Compte clôturé',
          Icon: UserX,
          tint: 'bg-[#F7ECFF] text-[#4B405E]',
          primary: (
            <Link href="/login">
              <Button variant="outline">Retour à la connexion</Button>
            </Link>
          ),
        };
      case 'NETWORK_TIMEOUT':
        return {
          title: 'Connexion lente ou délai dépassé',
          Icon: WifiOff,
          tint: 'bg-[#FFFBEB] text-[#B45309]',
          primary: onRetry ? (
            <Button variant="primary" onClick={onRetry} iconLeft={<RefreshCw className="w-4 h-4" />}>
              Relancer la requête
            </Button>
          ) : null,
        };
      default:
        return {
          title: 'Erreur serveur temporaire (5xx)',
          Icon: ServerCrash,
          tint: 'bg-[#FFF1F2] text-[#BE123C]',
          primary: onRetry ? (
            <Button variant="primary" onClick={onRetry} iconLeft={<RefreshCw className="w-4 h-4" />}>
              Réessayer
            </Button>
          ) : null,
        };
    }
  })();

  const Icon = config.Icon;

  return (
    <SurfaceCard className="py-10 px-6 max-w-2xl mx-auto text-center">
      <div
        className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-4 ${config.tint}`}
      >
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg sm:text-xl font-bold text-[#25005B]" role="alert">
        {config.title}
      </h2>
      <p className="mt-2 text-sm text-[#0D0920] leading-relaxed">{apiError.message}</p>
      {apiError.details ? (
        <p className="mt-1.5 text-xs text-[#5C5170] leading-relaxed">{apiError.details}</p>
      ) : null}

      {apiError.fieldErrors && apiError.fieldErrors.length > 0 ? (
        <ul className="mt-4 text-left bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 space-y-1.5 text-xs text-[#92400E]">
          {apiError.fieldErrors.map((err, i) => (
            <li key={`${err.field}-${i}`}>
              <span className="font-mono font-semibold">{err.field}</span> : {err.message}
            </li>
          ))}
        </ul>
      ) : null}

      {apiError.currentRevision || apiError.requestId ? (
        <p className="mt-4 text-xs text-[#7A6E8F] font-mono tabular-nums">
          {apiError.currentRevision ? `Révision serveur : v${apiError.currentRevision}` : ''}
          {apiError.currentRevision && apiError.requestId ? ' · ' : ''}
          {apiError.requestId ? `Réf. ${apiError.requestId}` : ''}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {config.primary}
        {onRetry && apiError.code !== 'REVISION_CONFLICT' && apiError.code !== 'NETWORK_TIMEOUT' && apiError.code !== 'SERVER_ERROR' ? (
          <Button variant="ghost" onClick={onRetry} iconLeft={<RefreshCw className="w-4 h-4" />}>
            Recharger
          </Button>
        ) : null}
      </div>
    </SurfaceCard>
  );
}

export function InlineFeedback({
  tone,
  title,
  message,
}: {
  tone: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}) {
  const styles = {
    success: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]',
    error: 'bg-[#FFF1F2] border-[#FECDD3] text-[#881337]',
    warning: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    info: 'bg-[#F7ECFF] border-[#E8DEF2] text-[#25005B]',
  };
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'error' || tone === 'warning' ? AlertTriangle : RefreshCw;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-sm ${styles[tone]}`}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {message ? <p className="text-xs mt-0.5 opacity-90 leading-relaxed">{message}</p> : null}
      </div>
    </div>
  );
}

export function OfflineStateView({ onRetry }: { onRetry?: () => void }) {
  return (
    <SurfaceCard className="py-10 px-6 max-w-2xl mx-auto text-center">
      <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-4 bg-[#FFFBEB] text-[#B45309]">
        <WifiOff className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg sm:text-xl font-bold text-[#25005B]">Connexion indisponible</h2>
      <p className="mt-2 text-sm text-[#5C5170] leading-relaxed">Vérifiez votre connexion Internet puis relancez la demande. Aucune action métier n’a été confirmée hors ligne.</p>
      {onRetry ? <Button className="mt-6" variant="primary" onClick={onRetry} iconLeft={<RefreshCw className="w-4 h-4" />}>Réessayer</Button> : null}
    </SurfaceCard>
  );
}

export function SavingState({ label = 'Enregistrement en cours…' }: { label?: string }) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5170]">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#D4C2E8] border-t-[#6D00D9] animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}
