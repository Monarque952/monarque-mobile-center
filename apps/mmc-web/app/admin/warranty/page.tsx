'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { warrantiesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { WarrantyClaim, WarrantyResolution } from '@/lib/types/openapi-v1';
import { WARRANTY_STATUS_META } from '@/lib/labels';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, StatusLabel, SurfaceCard, TextArea, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminWarrantyPage() {
  const { scenarioTick, announce } = useApp();
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resolutions, setResolutions] = useState<Record<string, WarrantyResolution[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await warrantiesApi.list();
      setClaims(list);
      const resolutionEntries = await Promise.all(list.map(async (claim) => [claim.id, await warrantiesApi.listResolutions(claim.id)] as const));
      setResolutions(Object.fromEntries(resolutionEntries));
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

  const transition = async (claim: WarrantyClaim, toState: string) => {
    const note = notes[claim.id]?.trim() || undefined;
    setBusyId(claim.id);
    try {
      const updated = await warrantiesApi.transition(claim.id, toState, { reason: note, evidenceRef: note });
      setClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      announce({
        tone: 'success',
        title: `Dossier SAV mis à jour`,
        description: `${updated.reference} → ${WARRANTY_STATUS_META[updated.status].label}`,
      });
      await load();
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

  const createResolution = async (claim: WarrantyClaim) => {
    const description = notes[claim.id]?.trim();
    if (!description) {
      announce({ tone: 'error', title: 'Résolution incomplète', description: 'Décrivez la solution proposée avant publication.' });
      return;
    }
    setBusyId(claim.id);
    try {
      await warrantiesApi.createResolution(claim.id, { resolutionType: 'REPAIR', description });
      announce({ tone: 'success', title: 'Résolution créée', description: 'La résolution doit ensuite être publiée par la transition serveur.' });
      await load();
    } catch (err) {
      announce({ tone: 'error', title: 'Création refusée', description: err instanceof Error ? err.message : 'Erreur serveur.' });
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
                {(resolutions[claim.id] ?? []).length > 0 ? <div className="rounded-xl border border-[#E8DEF2] bg-[#FBF8FE] p-3 text-xs text-[#5C5170]">Dernière résolution : <span className="font-semibold text-[#25005B]">{resolutions[claim.id][0].description}</span> · {resolutions[claim.id][0].status}</div> : null}
                <div className="pt-2 border-t border-[#F2EAF8] space-y-3">
                  {claim.backendStatus === 'IN_REVIEW' ? <div><FieldLabel htmlFor={`resolution-${claim.id}`}>Résolution proposée</FieldLabel><TextArea id={`resolution-${claim.id}`} value={notes[claim.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [claim.id]: event.target.value }))} placeholder="Décrivez le correctif ou la prise en charge proposée." /><div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" size="sm" loading={busyId === claim.id} onClick={() => void createResolution(claim)}>Créer la résolution</Button>{resolutions[claim.id]?.[0]?.status === 'OFFERED' ? <Button variant="primary" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'RESOLUTION_OFFERED')}>Publier la résolution</Button> : null}</div></div> : null}
                  {claim.backendStatus === 'OPENED' ? <Button variant="outline" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'TRIAGE')}>Passer en triage</Button> : null}
                  {claim.backendStatus === 'TRIAGE' ? <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'EVIDENCE_REQUIRED')}>Demander une preuve</Button><Button variant="outline" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'IN_REVIEW')}>Ouvrir l’examen</Button></div> : null}
                  {claim.backendStatus === 'EVIDENCE_REQUIRED' ? <div><TextInput aria-label="Référence de preuve SAV" value={notes[claim.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [claim.id]: event.target.value }))} placeholder="Référence de preuve contrôlée" /><Button className="mt-2" variant="outline" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'IN_REVIEW')}>Valider la preuve et examiner</Button></div> : null}
                  {claim.backendStatus === 'APPROVED' ? <Button variant="outline" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'EXECUTING')}>Démarrer la résolution</Button> : null}
                  {claim.backendStatus === 'EXECUTING' ? <Button variant="secondary" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'RESOLVED')}>Marquer résolu avec preuve</Button> : null}
                  {claim.backendStatus === 'RESOLVED' ? <Button variant="primary" size="sm" loading={busyId === claim.id} onClick={() => void transition(claim, 'CLOSED')}>Clôturer le SAV</Button> : null}
                </div>
              </SurfaceCard>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
