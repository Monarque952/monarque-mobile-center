'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { dossiersApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DossierRecord } from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META, SERVICE_TYPE_LABELS } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function InterventionsListPage() {
  const { scenarioTick } = useApp();
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await dossiersApi.list('client');
      setDossiers(list);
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
      title="Mes dossiers d’intervention"
      subtitle="Consultez l’historique complet de vos dépôts, diagnostics, devis et restitutions."
      action={
        <Link href="/interventions/new">
          <Button variant="primary" iconLeft={<Plus className="w-4 h-4" />}>
            Nouvelle intervention
          </Button>
        </Link>
      }
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : dossiers.length === 0 ? (
        <EmptyStateView
          title="Aucun dossier d’intervention"
          description="Créez une première demande pour obtenir un diagnostic et un devis en USD."
          actionLabel="Créer une intervention"
          actionHref="/interventions/new"
        />
      ) : (
        <div className="space-y-5">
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
        </div>
      )}
    </AppShell>
  );
}
