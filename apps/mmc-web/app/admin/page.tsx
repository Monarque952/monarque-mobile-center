'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { adminApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type {
  DossierRecord,
  OperationalMetrics,
  OutboxRecord,
} from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META, OUTBOX_STATUS_META } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminOverviewPage() {
  const { scenarioTick } = useApp();
  const [data, setData] = useState<{
    metrics: OperationalMetrics;
    recentDossiers: DossierRecord[];
    outbox: OutboxRecord[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await adminApi.getOverview();
      setData(overview);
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

  return (
    <AppShell
      mode="admin"
      title="Vue opérationnelle"
      subtitle="Indicateurs d’activité atelier, file des dossiers et suivi de distribution des notifications."
      action={
        <Link href="/admin/dossiers">
          <Button variant="secondary" iconRight={<ArrowRight className="w-4 h-4" />}>
            Gérer les dossiers
          </Button>
        </Link>
      }
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : !data || data.recentDossiers.length === 0 ? (
        <EmptyStateView
          title="Aucune activité opérationnelle"
          description="Aucun dossier ni événement d’outbox n’est présent dans ce jeu de données."
        />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <SurfaceCard className="bg-brand-soft">
              <p className="text-xs text-[#5C5170]">Dossiers ouverts</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.metrics.openDossiers}
              </p>
            </SurfaceCard>
            <SurfaceCard>
              <p className="text-xs text-[#5C5170]">Devis en attente client</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.metrics.awaitingQuoteAcceptance}
              </p>
            </SurfaceCard>
            <SurfaceCard>
              <p className="text-xs text-[#5C5170]">Réparations en cours</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.metrics.inRepairCount}
              </p>
            </SurfaceCard>
            <SurfaceCard>
              <p className="text-xs text-[#5C5170]">SAV en examen</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#25005B]">
                {data.metrics.pendingWarrantyClaims}
              </p>
            </SurfaceCard>
            <SurfaceCard>
              <p className="text-xs text-[#5C5170]">Fichiers en quarantaine</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#B45309]">
                {data.metrics.quarantinedAttachments}
              </p>
            </SurfaceCard>
            <SurfaceCard>
              <p className="text-xs text-[#5C5170]">Échecs outbox</p>
              <p className="mt-2 text-3xl font-bold font-display tabular-nums text-[#BE123C]">
                {data.metrics.failedOutboxCount}
              </p>
            </SurfaceCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#25005B]">Dossiers récents</h2>
                <Link href="/admin/dossiers" className="text-xs font-medium text-[#6D00D9] hover:underline">
                  Voir la file complète
                </Link>
              </div>
              <SurfaceCard className="p-0 overflow-hidden">
                {data.recentDossiers.map((dossier, idx) => {
                  const meta = DOSSIER_STATUS_META[dossier.status];
                  return (
                    <div
                      key={dossier.id}
                      className={`p-4 flex items-center justify-between gap-3 ${
                        idx < data.recentDossiers.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono font-semibold text-[#25005B]">
                          {dossier.reference} · {dossier.clientName}
                        </p>
                        <p className="text-sm font-medium text-[#0D0920] truncate mt-0.5">
                          {dossier.title}
                        </p>
                      </div>
                      <StatusLabel label={meta.label} tone={meta.tone} />
                    </div>
                  );
                })}
              </SurfaceCard>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#25005B]">Outbox notifications</h2>
                <Link href="/admin/notifications" className="text-xs font-medium text-[#6D00D9] hover:underline">
                  Détails
                </Link>
              </div>
              <SurfaceCard className="p-0 overflow-hidden">
                {data.outbox.map((item, idx) => {
                  const meta = OUTBOX_STATUS_META[item.status];
                  return (
                    <div
                      key={item.id}
                      className={`p-4 flex items-center justify-between gap-3 ${
                        idx < data.outbox.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-[#7A6E8F]">
                          {item.channel} · {item.template}
                        </p>
                        <p className="text-sm font-medium text-[#0D0920] truncate mt-0.5">
                          {item.recipientLabel}
                        </p>
                        <p className="text-[11px] text-[#7A6E8F] tabular-nums">
                          {formatDateFr(item.lastAttemptAt, true)}
                        </p>
                      </div>
                      <StatusLabel label={meta.label} tone={meta.tone} />
                    </div>
                  );
                })}
              </SurfaceCard>
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
