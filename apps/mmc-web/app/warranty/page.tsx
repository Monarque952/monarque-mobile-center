'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Paperclip, Plus, ShieldCheck, X } from 'lucide-react';
import { dossiersApi, warrantiesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ApiClientError, type DossierRecord, type WarrantyClaim, type WarrantyResolution } from '@/lib/types/openapi-v1';
import { SCAN_STATUS_META, WARRANTY_STATUS_META, formatBytes } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import {
  Button,
  FieldLabel,
  SelectInput,
  StatusLabel,
  SurfaceCard,
  TextArea,
  TextInput,
} from '@/components/ui/primitives';
import {
  ApiErrorView,
  EmptyStateView,
  InlineFeedback,
  LoadingGrid,
} from '@/components/ui/state-views';

export default function WarrantyPage() {
  const { scenarioTick, announce } = useApp();
  const [claims, setClaims] = useState<WarrantyClaim[]>([]);
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, WarrantyResolution[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [dossierId, setDossierId] = useState('');
  const [reason, setReason] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [claimList, dossierList] = await Promise.all([
        warrantiesApi.list(),
        dossiersApi.list('client'),
      ]);
      setClaims(claimList);
      setDossiers(dossierList);
      const resolutionEntries = await Promise.all(claimList.map(async (claim) => [claim.id, await warrantiesApi.listResolutions(claim.id)] as const));
      setResolutions(Object.fromEntries(resolutionEntries));
      if (dossierList.length > 0 && !dossierId) {
        setDossierId(dossierList[0].id);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [dossierId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!dossierId) {
      setFormError('Sélectionnez le dossier concerné.');
      return;
    }
    if (reason.trim().length < 10) {
      setFormError('Décrivez le problème constaté (10 caractères minimum).');
      return;
    }
    setSubmitting(true);
    try {
      const created = await warrantiesApi.create({
        dossierId,
        reason,
        evidenceRef: evidenceRef.trim() || undefined,
      });
      setClaims((prev) => [created, ...prev]);
      setFormOpen(false);
      setReason('');
      setEvidenceRef('');
      announce({
        tone: 'success',
        title: 'Demande SAV transmise',
        description: `Référence ${created.reference}.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur serveur.');
    } finally {
      setSubmitting(false);
    }
  };

  const decideResolution = async (claim: WarrantyClaim, resolution: WarrantyResolution, decision: 'ACCEPT' | 'DECLINE') => {
    setDecisionBusy(resolution.id);
    try {
      await warrantiesApi.decideResolution(claim.id, resolution.id, decision);
      announce({ tone: 'success', title: decision === 'ACCEPT' ? 'Résolution acceptée' : 'Résolution refusée', description: 'La décision a été transmise à l’équipe MMC.' });
      await load();
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.code === 'REVISION_CONFLICT')) {
        announce({ tone: 'info', title: 'Résolution modifiée', description: 'La résolution n’est plus à jour. Le dossier a été rechargé.' });
        await load();
      } else {
        announce({ tone: 'error', title: 'Décision impossible', description: err instanceof Error ? err.message : 'Erreur serveur.' });
      }
    } finally {
      setDecisionBusy(null);
    }
  };

  return (
    <AppShell
      mode="client"
      title="Garantie & SAV"
      subtitle="Déclarez un incident post-intervention, suivez votre éligibilité, les preuves transmises et les motifs de décision."
      action={
        <Button
          variant="primary"
          onClick={() => {
            setFormError(null);
            setFormOpen(true);
          }}
          iconLeft={<Plus className="w-4 h-4" />}
        >
          Ouvrir une demande SAV
        </Button>
      }
    >
      {loading ? (
        <LoadingGrid rows={2} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : claims.length === 0 ? (
        <EmptyStateView
          title="Aucune demande de garantie ou SAV"
          description="Si un incident survient après restitution d’un appareil, vous pouvez ouvrir un dossier SAV rattaché à l’intervention initiale."
          actionLabel="Ouvrir une demande SAV"
          onAction={() => setFormOpen(true)}
          icon={<ShieldCheck className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const meta = WARRANTY_STATUS_META[claim.status];
            return (
              <SurfaceCard key={claim.id} className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#F2EAF8]">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C5170]">
                      <span className="font-mono font-semibold text-[#25005B]">
                        {claim.reference}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{claim.dossierReference}</span>
                      <span aria-hidden="true">·</span>
                      <span>{claim.deviceLabel}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#0D0920]">{claim.reason}</p>
                    <p className="mt-1 text-xs text-[#7A6E8F] tabular-nums">
                      Éligibilité serveur :{' '}
                      <span className={claim.eligible ? 'text-[#007A85] font-semibold' : 'text-[#BE123C] font-semibold'}>
                        {claim.eligible ? 'Éligible' : 'Hors garantie'}
                      </span>{' '}
                      · Fenêtre jusqu’au {formatDateFr(claim.eligibilityWindowEnd)}
                    </p>
                  </div>
                  <StatusLabel label={meta.label} tone={meta.tone} />
                </div>

                {claim.resolutionNote ? (
                  <InlineFeedback
                    tone="info"
                    title="Suivi / Résolution"
                    message={claim.resolutionNote}
                  />
                ) : null}

                {claim.refusalReason ? (
                  <InlineFeedback
                    tone="error"
                    title="Motif explicite de refus"
                    message={claim.refusalReason}
                  />
                ) : null}

                {(resolutions[claim.id] ?? []).length > 0 ? (
                  <div className="rounded-2xl border border-[#E8DEF2] bg-[#FBF8FE] p-4 space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#6D00D9]">Résolutions proposées</p>
                    {(resolutions[claim.id] ?? []).map((resolution, index) => {
                      const latestOffered = index === 0 && resolution.status === 'OFFERED' && claim.backendStatus === 'RESOLUTION_OFFERED';
                      return <div key={resolution.id} className="rounded-xl bg-white border border-[#E8DEF2] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-[#25005B]">{resolution.resolutionType.replaceAll('_', ' ')}</p><StatusLabel label={resolution.status === 'OFFERED' ? 'À votre décision' : resolution.status} tone={resolution.status === 'OFFERED' ? 'warning' : resolution.status === 'ACCEPTED' ? 'success' : 'neutral'} /></div>
                        <p className="mt-2 text-sm text-[#5C5170]">{resolution.description}</p>
                        {latestOffered ? <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="danger" loading={decisionBusy === resolution.id} onClick={() => void decideResolution(claim, resolution, 'DECLINE')}>Refuser la résolution</Button><Button size="sm" variant="primary" loading={decisionBusy === resolution.id} onClick={() => void decideResolution(claim, resolution, 'ACCEPT')}>Accepter la résolution</Button></div> : null}
                      </div>;
                    })}
                  </div>
                ) : null}

                {claim.evidences.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#5C5170]">Preuves rattachées</p>
                    {claim.evidences.map((evi) => {
                      const scanMeta = SCAN_STATUS_META[evi.scanStatus];
                      return (
                        <div
                          key={evi.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E8DEF2] bg-[#FBF8FE] px-3.5 py-2.5 text-xs"
                        >
                          <span className="inline-flex items-center gap-2 font-medium text-[#0D0920]">
                            <Paperclip className="w-3.5 h-3.5 text-[#6D00D9]" aria-hidden="true" />
                            <span>{evi.fileName}</span>
                            <span className="text-[#7A6E8F] font-mono tabular-nums">
                              ({formatBytes(evi.sizeBytes)})
                            </span>
                          </span>
                          <StatusLabel label={scanMeta.label} tone={scanMeta.tone} />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0920]/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Nouvelle demande SAV"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-[#E8DEF2] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#25005B]">Nouvelle demande garantie / SAV</h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fermer"
                className="min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center hover:bg-[#F7ECFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError ? (
              <div className="mb-4">
                <InlineFeedback tone="error" title="Validation requise" message={formError} />
              </div>
            ) : null}
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <FieldLabel htmlFor="war-dossier" required>
                  Dossier d’origine
                </FieldLabel>
                <SelectInput
                  id="war-dossier"
                  value={dossierId}
                  onChange={(e) => setDossierId(e.target.value)}
                >
                  {dossiers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.reference} — {d.deviceLabel}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="war-reason" required>
                  Motif de la demande
                </FieldLabel>
                <TextArea
                  id="war-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Décrivez précisément le défaut constaté après intervention..."
                />
              </div>
              <div>
                <FieldLabel htmlFor="war-evidence">Référence de preuve (facultatif)</FieldLabel>
                <TextInput id="war-evidence" value={evidenceRef} onChange={(e) => setEvidenceRef(e.target.value)} placeholder="Référence communiquée par l’équipe MMC" />
                <p className="mt-1 text-xs text-[#7A6E8F]">Aucun faux téléversement n’est créé ici. Les médias restent soumis au stockage et au scan sécurisés de la messagerie.</p>
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <Button variant="outline" onClick={() => setFormOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" loading={submitting}>
                  Transmettre la demande
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
