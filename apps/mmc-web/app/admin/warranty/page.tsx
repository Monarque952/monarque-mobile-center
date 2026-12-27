'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { warrantiesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { WarrantyClaim } from '@/lib/types/openapi-v1';
import { WARRANTY_STATUS_META } from '@/lib/labels';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminWarrantyPage() {
  const { scenarioTick, announce } = useApp();
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await warrantiesApi.list();
      setClaims(list);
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

  const decide = async (id: string, status: 'APPROVED' | 'RESOLVED' | 'REJECTED', note: string) => {
    setBusyId(id);
    try {
      const updated = await warrantiesApi.resolve(id, status, note);
      setClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      announce({
        tone: 'success',
        title: `Dossier SAV mis à jour`,
        description: `${updated.reference} → ${WARRANTY_STATUS_META[updated.status].label}`,
      });
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Action refusée',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      mode="admin"
      title="Garanties & SAV"
      subtitle="Instruction des demandes clients, décision d’éligibilité et motifs de refus explicites."
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : claims.length === 0 ? (
        <EmptyStateView
          title="Aucune demande SAV à instruire"
          description="La file garantie/SAV est vide."
          icon={<ShieldCheck className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-4">
          {claims.map((claim) => {
            const meta = WARRANTY_STATUS_META[claim.status];
            return (
              <SurfaceCard key={claim.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#25005B] font-semibold">
                      {claim.reference} · {claim.dossierReference} · {claim.clientName}
                    </p>
                    <h3 className="text-base font-bold text-[#0D0920] mt-1">{claim.reason}</h3>
                    <p className="text-xs text-[#5C5170] mt-1">
                      {claim.deviceLabel} ·{' '}
                      {claim.eligible ? 'Éligible côté serveur' : 'Hors fenêtre de garantie'}
                    </p>
                  </div>
                  <StatusLabel label={meta.label} tone={meta.tone} />
                </div>
                {claim.refusalReason ? (
                  <p className="text-xs text-[#BE123C] bg-[#FFF1F2] border border-[#FECDD3] rounded-xl px-3.5 py-2.5">
                    Motif de refus : {claim.refusalReason}
                  </p>
                ) : null}
                {claim.resolutionNote ? (
                  <p className="text-xs text-[#25005B] bg-[#F7ECFF] border border-[#E8DEF2] rounded-xl px-3.5 py-2.5">
                    Note : {claim.resolutionNote}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F2EAF8]">
                  <Button
                    variant="outline"
                    size="sm"
                    loading={busyId === claim.id}
                    onClick={() =>
                      decide(claim.id, 'APPROVED', 'Prise en charge SAV validée par le support.')
                    }
                  >
                    Approuver
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === claim.id}
                    onClick={() =>
                      decide(claim.id, 'RESOLVED', 'Correctif appliqué et vérifié en atelier.')
                    }
                  >
                    Marquer résolu
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busyId === claim.id}
                    onClick={() =>
                      decide(
                        claim.id,
                        'REJECTED',
                        'Incident hors périmètre de la garantie technique initialement délivrée.'
                      )
                    }
                  >
                    Refuser avec motif
                  </Button>
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
