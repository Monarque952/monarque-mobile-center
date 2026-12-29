'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  FileText,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  MessageSquare,
  Plus,
  Smartphone,
} from 'lucide-react';
import { dashboardApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DashboardSnapshot } from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META, SERVICE_TYPE_LABELS } from '@/lib/labels';
import { formatDateFr, formatMoney } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function ClientDashboardPage() {
  const { scenarioTick, setUnreadNotifications, liveApi, user } = useApp();
  const [data, setData] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snapshot = await dashboardApi.getSnapshot();
      setData(snapshot);
      setUnreadNotifications(snapshot.unreadNotifications.length);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [setUnreadNotifications]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const isEmpty =
    data &&
    data.activeDossiers.length === 0 &&
    data.pendingQuotes.length === 0 &&
    data.devices.length === 0;

  return (
    <AppShell
      mode="client"
      title="Tableau de bord"
      subtitle="Suivez vos interventions, validez vos devis dans la devise proposée et échangez avec l’atelier MonarQue Mobile Center."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/services">
            <Button variant="primary" iconLeft={<Plus className="w-4 h-4" />}>
              Créer une intervention
            </Button>
          </Link>
          <Link href="/callback">
            <Button variant="outline" iconLeft={<MessageSquare className="w-4 h-4" />}>
              Être rappelé
            </Button>
          </Link>
        </div>
      }
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : !data || isEmpty ? (
        <div className="space-y-6">
          <EmptyStateView
            title="Bienvenue sur votre espace MonarQue Mobile Center"
            description="Aucun dossier actif ni appareil enregistré pour le moment. Enregistrez votre smartphone ou créez votre première demande d’intervention."
            actionLabel="Créer une intervention"
            actionHref="/services"
            icon={<Smartphone className="w-6 h-6" />}
          />
          <QuickAccessFooter liveApi={liveApi} canAccessInternal={!liveApi || user.permissions?.includes('profile:read:any') === true} />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Primary Welcome & Metric Strip (flat single-elevation) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SurfaceCard className="bg-brand-soft">
              <div className="flex items-center justify-between text-xs text-[#5C5170]">
                <span>Dossiers actifs</span>
                <FolderKanban className="w-4 h-4 text-[#6D00D9]" aria-hidden="true" />
              </div>
              <p className="mt-3 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.activeDossiers.length}
              </p>
              <p className="mt-1 text-xs text-[#5C5170]">
                Suivi temps réel des étapes serveur
              </p>
            </SurfaceCard>

            <SurfaceCard>
              <div className="flex items-center justify-between text-xs text-[#5C5170]">
                <span>Devis en attente</span>
                <FileText className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              </div>
              <p className="mt-3 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.pendingQuotes.length}
              </p>
              <p className="mt-1 text-xs text-[#5C5170] tabular-nums">
                {data.pendingQuotes[0]
                  ? `Prochaine décision : ${formatMoney(data.pendingQuotes[0].totalUsd, data.pendingQuotes[0].currency)}`
                  : 'Aucune décision en attente'}
              </p>
            </SurfaceCard>

            <SurfaceCard>
              <div className="flex items-center justify-between text-xs text-[#5C5170]">
                <span>Appareils suivis</span>
                <Smartphone className="w-4 h-4 text-[#008A96]" aria-hidden="true" />
              </div>
              <p className="mt-3 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.devices.length}
              </p>
              <p className="mt-1 text-xs text-[#5C5170]">
                Inventaire actif non archivé
              </p>
            </SurfaceCard>

            <SurfaceCard>
              <div className="flex items-center justify-between text-xs text-[#5C5170]">
                <span>Messages & alertes</span>
                <Bell className="w-4 h-4 text-[#6D00D9]" aria-hidden="true" />
              </div>
              <p className="mt-3 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.unreadNotifications.length}
              </p>
              <p className="mt-1 text-xs text-[#5C5170]">
                {data.unreadMessagesCount} message non lu en messagerie · {data.unreadNotifications.length} alerte(s) non lue(s)
              </p>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Active Dossiers List */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-bold text-[#25005B]">Dossiers en cours</h2>
                <Link
                  href="/interventions"
                  className="text-sm font-medium text-[#6D00D9] hover:underline whitespace-nowrap"
                >
                  Tout voir
                </Link>
              </div>

              <SurfaceCard className="p-0 overflow-hidden">
                {data.activeDossiers.map((dossier, idx) => {
                  const statusMeta = DOSSIER_STATUS_META[dossier.status];
                  return (
                    <Link
                      key={dossier.id}
                      href={`/interventions/${dossier.id}`}
                      className={`block p-5 hover:bg-[#FBF8FE] transition-colors ${
                        idx < data.activeDossiers.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C5170]">
                          <span className="font-mono font-semibold text-[#25005B]">
                            {dossier.reference}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{SERVICE_TYPE_LABELS[dossier.serviceType]}</span>
                        </div>
                        <StatusLabel label={statusMeta.label} tone={statusMeta.tone} />
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-[#0D0920]">
                        {dossier.title}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A6E8F]">
                        <span>{dossier.deviceLabel}</span>
                        <span className="tabular-nums">
                          Mis à jour le {formatDateFr(dossier.updatedAt)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </SurfaceCard>

              {data.pendingQuotes[0] ? (
                <SurfaceCard tinted className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#6D00D9]">
                      Action recommandée · {data.pendingQuotes[0].dossierReference}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-[#25005B] tabular-nums">
                      Devis révision {data.pendingQuotes[0].revision} prêt :{' '}
                      {formatMoney(data.pendingQuotes[0].totalUsd, data.pendingQuotes[0].currency)}
                    </h3>
                    <p className="text-xs text-[#5C5170] mt-1 tabular-nums">
                      Valable jusqu’au {formatDateFr(data.pendingQuotes[0].expiresAt)} · Devise {data.pendingQuotes[0].currency}
                    </p>
                  </div>
                  <Link href={`/interventions/${data.pendingQuotes[0].dossierId}`}>
                    <Button variant="secondary" iconRight={<ArrowRight className="w-4 h-4" />}>
                      Examiner le devis
                    </Button>
                  </Link>
                </SurfaceCard>
              ) : null}
            </div>

            {/* Right Column: Notifications & Devices */}
            <div className="space-y-6">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#25005B]">Notifications récentes</h2>
                  <Link href="/notifications" className="text-xs font-medium text-[#6D00D9] hover:underline">
                    Gérer
                  </Link>
                </div>
                <SurfaceCard className="p-0 overflow-hidden">
                  {data.unreadNotifications.length === 0 ? (
                    <p className="p-5 text-sm text-[#5C5170]">Aucune notification non lue.</p>
                  ) : (
                    data.unreadNotifications.map((notif, idx) => (
                      <Link
                        key={notif.id}
                        href={notif.href ?? '/notifications'}
                        className={`block p-4 hover:bg-[#FBF8FE] transition-colors ${
                          idx < data.unreadNotifications.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#0D0920]">{notif.title}</p>
                        <p className="mt-1 text-xs text-[#5C5170] leading-relaxed">{notif.body}</p>
                        <p className="mt-1.5 text-[11px] text-[#7A6E8F] tabular-nums">
                          {formatDateFr(notif.createdAt, true)}
                        </p>
                      </Link>
                    ))
                  )}
                </SurfaceCard>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#25005B]">Mes appareils</h2>
                  <Link href="/devices" className="text-xs font-medium text-[#6D00D9] hover:underline">
                    Ouvrir
                  </Link>
                </div>
                <SurfaceCard className="p-0 overflow-hidden">
                  {data.devices.map((dev, idx) => (
                    <div
                      key={dev.id}
                      className={`p-4 flex items-center justify-between gap-3 ${
                        idx < data.devices.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0D0920] truncate">
                          {dev.brand} {dev.model}
                        </p>
                        <p className="text-xs text-[#5C5170] truncate">
                          {dev.storage} · {dev.color}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-[#7A6E8F] shrink-0">
                        ···{dev.serialOrImei.slice(-4)}
                      </span>
                    </div>
                  ))}
                </SurfaceCard>
              </section>
            </div>
          </div>

          <QuickAccessFooter liveApi={liveApi} canAccessInternal={!liveApi || user.permissions?.includes('profile:read:any') === true} />
        </div>
      )}
    </AppShell>
  );
}

function QuickAccessFooter({ liveApi, canAccessInternal }: { liveApi: boolean; canAccessInternal: boolean }) {
  return (
    <div className="pt-4 border-t border-[#E8DEF2] flex flex-wrap items-center justify-between gap-4 text-xs text-[#5C5170]">
      <p>
        {liveApi
          ? 'Session sécurisée par l’API · Montants affichés exclusivement en USD.'
          : 'Session pré-connectée en mode démonstration · Montants affichés exclusivement en USD.'}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/messages" className="inline-flex items-center gap-1.5 font-medium text-[#25005B] hover:underline">
          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Messagerie privée</span>
        </Link>
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-[#25005B] hover:underline">
          <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Connexion / Session</span>
        </Link>
        {canAccessInternal ? (
          <Link href="/admin" className="inline-flex items-center gap-1.5 font-medium text-[#6D00D9] hover:underline">
            <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Console interne</span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
