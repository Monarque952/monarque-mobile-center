'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Stethoscope } from 'lucide-react';
import { dossiersApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DossierRecord } from '@/lib/types/openapi-v1';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import {
  Button,
  FieldLabel,
  SelectInput,
  SurfaceCard,
  TextArea,
  TextInput,
} from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminDiagnosticsPage() {
  const { scenarioTick, announce } = useApp();
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [selectedId, setSelectedId] = useState('');
  const [summary, setSummary] = useState('');
  const [findings, setFindings] = useState('');
  const [recommendedAction, setRecommendedAction] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await dossiersApi.list('admin');
      const detailed = await Promise.all(list.map((dossier) => dossiersApi.getById(dossier.id)));
      setDossiers(detailed);
      if (detailed.length > 0 && !selectedId) setSelectedId(detailed[0].id);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || summary.trim().length < 5 || findings.trim().length < 5 || recommendedAction.trim().length < 5) {
      announce({
        tone: 'error',
        title: 'Champs incomplets',
        description: 'Renseignez le résumé, les constatations techniques et l’action recommandée.',
      });
      return;
    }
    setSaving(true);
    try {
      const updated = await dossiersApi.addDiagnostic(selectedId, summary, recommendedAction, findings);
      setDossiers((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setSummary('');
      setFindings('');
      setRecommendedAction('');
      announce({
        tone: 'success',
        title: 'Nouvelle révision de diagnostic publiée',
        description: `Dossier ${updated.reference}.`,
      });
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Publication impossible',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="admin"
      title="Diagnostics versionnés"
      subtitle="Publiez de nouvelles versions de diagnostic tout en préservant l’historique antérieur."
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : dossiers.length === 0 ? (
        <EmptyStateView
          title="Aucun dossier disponible"
          description="Aucun dossier ne permet encore de publier un diagnostic."
          icon={<Stethoscope className="w-6 h-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <SurfaceCard className="lg:col-span-1">
            <h2 className="text-base font-bold text-[#25005B] mb-4">Publier une révision</h2>
            <form onSubmit={handlePublish} className="space-y-4">
              <div>
                <FieldLabel htmlFor="diag-dossier" required>
                  Dossier
                </FieldLabel>
                <SelectInput
                  id="diag-dossier"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {dossiers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.reference} — {d.deviceLabel}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="diag-summary" required>
                  Résumé technique
                </FieldLabel>
                <TextInput
                  id="diag-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Ex. Contrôle batterie & circuit de charge"
                />
              </div>
              <div>
                <FieldLabel htmlFor="diag-action" required>
                  Action recommandée
                </FieldLabel>
                <TextArea
                  id="diag-action"
                  value={recommendedAction}
                  onChange={(e) => setRecommendedAction(e.target.value)}
                  placeholder="Intervention préconisée avant émission du devis USD..."
                />
              </div>
              <div>
                <FieldLabel htmlFor="diag-findings" required>
                  Constatations techniques
                </FieldLabel>
                <TextArea
                  id="diag-findings"
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Une constatation par ligne : test effectué, anomalie observée..."
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                className="w-full"
                iconLeft={<Plus className="w-4 h-4" />}
              >
                Publier la version
              </Button>
            </form>
          </SurfaceCard>

          <div className="lg:col-span-2 space-y-4">
            {dossiers.map((d) => (
              <SurfaceCard key={d.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2EAF8]">
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#25005B]">{d.reference}</p>
                    <h3 className="text-sm font-bold text-[#0D0920]">{d.deviceLabel}</h3>
                  </div>
                  <span className="text-xs text-[#7A6E8F] tabular-nums">
                    {d.diagnostics.length} version{d.diagnostics.length > 1 ? 's' : ''}
                  </span>
                </div>
                {d.diagnostics.length === 0 ? (
                  <p className="text-xs text-[#7A6E8F]">Aucun diagnostic publié.</p>
                ) : (
                  <div className="space-y-3">
                    {d.diagnostics.map((rev) => (
                      <div
                        key={rev.id}
                        className={`rounded-xl border p-3.5 text-sm ${
                          rev.isCurrent
                            ? 'bg-[#F7ECFF]/60 border-[#D4C2E8]'
                            : 'bg-white border-[#E8DEF2]'
                        }`}
                      >
                        <div className="flex flex-wrap justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#25005B]">
                            Version {rev.version}
                            {rev.isCurrent ? ' · Active' : ''}
                          </span>
                          <span className="text-[#7A6E8F] tabular-nums">
                            {rev.authorName} · {formatDateFr(rev.createdAt, true)}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-[#0D0920]">{rev.summary}</p>
                        <p className="mt-1 text-xs text-[#5C5170]">{rev.recommendedAction}</p>
                      </div>
                    ))}
                  </div>
                )}
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
