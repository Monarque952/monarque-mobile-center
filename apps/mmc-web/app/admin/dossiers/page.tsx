'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FolderKanban } from 'lucide-react';
import { adminApi, dossiersApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DossierRecord, TechnicianSummary } from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META, SERVICE_TYPE_LABELS } from '@/lib/labels';
import { AppShell } from '@/components/shell/app-shell';
import { SelectInput, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminDossiersPage() {
  const { scenarioTick, announce } = useApp();
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, techs] = await Promise.all([
        dossiersApi.list('admin'),
        adminApi.listTechnicians(),
      ]);
      setDossiers(list);
      setTechnicians(techs);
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

  const handleAssign = async (dossierId: string, technicianId: string) => {
    if (!technicianId) return;
    setAssigningId(dossierId);
    try {
      const updated = await adminApi.assignTechnician(dossierId, technicianId);
      setDossiers((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      announce({
        tone: 'success',
        title: 'Technicien assigné',
        description: `${updated.reference} confié à ${updated.assignedTechnicianName}.`,
      });
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Assignation refusée',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setAssigningId(null);
    }
  };

  return (
    <AppShell
      mode="admin"
      title="Dossiers atelier & assignation"
      subtitle="Suivez la file interne et assignez les interventions aux techniciens selon les autorisations serveur."
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : dossiers.length === 0 ? (
        <EmptyStateView
          title="Aucun dossier en file d’atelier"
          description="Les nouveaux dépôts clients apparaîtront ici."
          icon={<FolderKanban className="w-6 h-6" />}
        />
      ) : (
        <SurfaceCard className="p-0 overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E8DEF2] text-left text-xs text-[#7A6E8F] bg-[#FBF8FE]">
                <th className="py-3.5 px-5 font-medium">Référence</th>
                <th className="py-3.5 px-4 font-medium">Client / Appareil</th>
                <th className="py-3.5 px-4 font-medium">Service</th>
                <th className="py-3.5 px-4 font-medium">Statut</th>
                <th className="py-3.5 px-5 font-medium">Technicien assigné</th>
              </tr>
            </thead>
            <tbody>
              {dossiers.map((dossier) => {
                const meta = DOSSIER_STATUS_META[dossier.status];
                return (
                  <tr
                    key={dossier.id}
                    className="border-b last:border-b-0 border-[#F2EAF8] hover:bg-[#FBF8FE]"
                  >
                    <td className="py-3.5 px-5 align-middle">
                      <Link
                        href={`/interventions/${dossier.id}`}
                        className="font-mono font-semibold text-[#25005B] hover:underline"
                      >
                        {dossier.reference}
                      </Link>
                      <p className="text-[11px] text-[#7A6E8F] tabular-nums">Rév. {dossier.revision}</p>
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      <p className="font-semibold text-[#0D0920]">{dossier.clientName}</p>
                      <p className="text-xs text-[#5C5170]">{dossier.deviceLabel}</p>
                    </td>
                    <td className="py-3.5 px-4 align-middle text-xs text-[#4B405E]">
                      {SERVICE_TYPE_LABELS[dossier.serviceType]}
                    </td>
                    <td className="py-3.5 px-4 align-middle">
                      <StatusLabel label={meta.label} tone={meta.tone} />
                    </td>
                    <td className="py-3.5 px-5 align-middle w-60">
                      <SelectInput
                        aria-label={`Assigner un technicien au dossier ${dossier.reference}`}
                        value={dossier.assignedTechnicianId ?? ''}
                        disabled={assigningId === dossier.id}
                        onChange={(e) => handleAssign(dossier.id, e.target.value)}
                      >
                        <option value="">Non assigné</option>
                        {technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} ({t.activeAssignments})
                          </option>
                        ))}
                      </SelectInput>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </SurfaceCard>
      )}
    </AppShell>
  );
}
