'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { dossiersApi, serviceRequestsApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DossierRecord, ServiceRequestRecord } from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META, SERVICE_TYPE_LABELS } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function InterventionsListPage() {
  const { scenarioTick } = useApp();
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [requests, setRequests] = useState<ServiceRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, requestList] = await Promise.all([dossiersApi.list('client'), serviceRequestsApi.list()]);
      setDossiers(list);
      setRequests(requestList);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const filtered = dossiers.filter((item) => {
    const isClosed = item.status === 'DELIVERED' || item.status === 'CANCELLED';
    if (statusFilter === 'OPEN' && isClosed) return false;
    if (statusFilter === 'CLOSED' && !isClosed) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.reference.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q) ||
      item.deviceLabel.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell
      mode="client"
      title="Mes demandes"
      subtitle="Suivez vos demandes de service, vos interventions et les prochaines actions de MMC."
      action={
        <Link href="/services">
          <Button variant="primary" iconLeft={<Plus className="w-4 h-4" />}>
            Demander un service
          </Button>
        </Link>
      }
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : dossiers.length === 0 && requests.length === 0 ? (
        <EmptyStateView
          title="Aucune demande pour le moment"
          description="Décrivez votre besoin pour que l’équipe MonarQue puisse vous proposer la prochaine étape."
          actionLabel="Demander un service"
          actionHref="/services"
        />
      ) : (
        <div className="space-y-5">
          {requests.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-[#25005B]">Demandes de service</h2><span className="text-xs text-[#7A6E8F]">Suivi par l’équipe MMC</span></div>
              <SurfaceCard className="p-0 overflow-hidden">
                {requests.map((request, idx) => (
                  <Link key={request.id} href={`/requests/${request.id}`} className={`block p-5 hover:bg-[#FBF8FE] transition-colors ${idx < requests.length - 1 ? 'border-b border-[#F2EAF8]' : ''}`}>
                    <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-[#0D0920] truncate">{request.title}</p><p className="mt-1 text-xs text-[#5C5170]">{request.service?.name ?? 'Service demandé'} · {request.channel === 'HOME' ? 'À domicile' : 'En boutique'}</p></div><StatusLabel label={request.clientStatus.label} tone={request.clientStatus.code === 'ACTION_REQUIRED' ? 'warning' : 'brand'} /></div>
                    <p className="mt-2 text-xs text-[#7A6E8F]">Prochaine étape : {request.clientStatus.nextAction === 'WAIT_FOR_MMC' ? 'attendre le retour de MMC' : request.clientStatus.nextAction}</p>
                  </Link>
                ))}
              </SurfaceCard>
            </section>
          ) : null}

          {dossiers.length > 0 ? <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F7ECFF] rounded-xl w-fit">
              {[
                { id: 'ALL', label: 'Tous' },
                { id: 'OPEN', label: 'En cours' },
                { id: 'CLOSED', label: 'Clôturés' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id as 'ALL' | 'OPEN' | 'CLOSED')}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white text-[#25005B] shadow-sm font-semibold'
                      : 'text-[#5C5170]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="w-4 h-4 text-[#7A6E8F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <TextInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher référence ou modèle..."
                className="pl-10"
              />
            </div>
          </div>

          <SurfaceCard className="p-0 overflow-hidden">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C5170]">
                Aucun dossier ne correspond à votre recherche.
              </p>
            ) : (
              filtered.map((dossier, idx) => {
                const meta = DOSSIER_STATUS_META[dossier.status];
                return (
                  <Link
                    key={dossier.id}
                    href={`/interventions/${dossier.id}`}
                    className={`flex items-center justify-between gap-4 p-5 hover:bg-[#FBF8FE] transition-colors ${
                      idx < filtered.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C5170]">
                        <span className="font-mono font-semibold text-[#25005B]">
                          {dossier.reference}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{SERVICE_TYPE_LABELS[dossier.serviceType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Rév. {dossier.revision}</span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-[#0D0920] truncate">
                        {dossier.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#7A6E8F] truncate">
                        {dossier.deviceLabel} · {dossier.intakeLocation} ·{' '}
                        {formatDateFr(dossier.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden sm:block">
                        <StatusLabel label={meta.label} tone={meta.tone} />
                      </div>
                      <ChevronRight className="w-5 h-5 text-[#7A6E8F]" aria-hidden="true" />
                    </div>
                  </Link>
                );
              })
            )}
          </SurfaceCard>
          </> : null}</div>
      )}
    </AppShell>
  );
}
