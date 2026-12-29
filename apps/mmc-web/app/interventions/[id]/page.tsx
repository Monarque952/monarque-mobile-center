'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, MessageSquare, Paperclip, Stethoscope, Star } from 'lucide-react';
import { dossiersApi, quotesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import {
  ApiClientError,
  type AllowedTransition,
  type DossierRecord,
} from '@/lib/types/openapi-v1';
import {
  DOSSIER_STATUS_META,
  SCAN_STATUS_META,
  SERVICE_TYPE_LABELS,
  CLIENT_NEXT_ACTION_LABELS,
  formatBytes,
} from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, InlineFeedback, LoadingGrid } from '@/components/ui/state-views';
import { DossierTimeline } from '@/components/features/dossier-timeline';
import { QuoteCard } from '@/components/features/quote-card';

export default function DossierDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { scenarioTick, announce } = useApp();

  const [dossier, setDossier] = useState<DossierRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<'overview' | 'diagnostics' | 'quotes' | 'evidences'>('overview');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setConflictBanner(null);
    try {
      const record = await dossiersApi.getById(id);
      setDossier(record);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const handleTransition = async (transition: AllowedTransition) => {
    if (!dossier) return;
    if (transition.action === 'ACCEPT_QUOTE') {
      setTab('quotes');
      return;
    }
    setBusyAction(transition.action);
    setConflictBanner(null);
    try {
      const updated = await dossiersApi.transition(
        dossier.id,
        transition.action,
        dossier.revision
      );
      setDossier(updated);
      announce({
        tone: 'success',
        title: 'Transition effectuée',
        description: `Nouvel état : ${DOSSIER_STATUS_META[updated.status].label}.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'REVISION_CONFLICT') {
        setConflictBanner(err.message);
      } else {
        announce({
          tone: 'error',
          title: 'Transition refusée',
          description: err instanceof Error ? err.message : 'Erreur serveur.',
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuoteDecision = async (
    quoteId: string,
    decision: 'ACCEPT' | 'DECLINE',
    expectedRevision: number,
  ) => {
    await quotesApi.decide(quoteId, decision, expectedRevision);
    await load();
  };

  return (
    <AppShell
      mode="client"
      title={dossier ? `Dossier ${dossier.reference}` : 'Détail du dossier'}
      subtitle={dossier ? `${dossier.deviceLabel} · ${SERVICE_TYPE_LABELS[dossier.serviceType]}` : undefined}
      action={
        <div className="flex items-center gap-2">
          <Link href="/interventions">
            <Button variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>
              Dossiers
            </Button>
          </Link>
          <Link href="/messages">
            <Button variant="outline" iconLeft={<MessageSquare className="w-4 h-4" />}>
              Messagerie
            </Button>
          </Link>
        </div>
      }
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/interventions" backLabel="Voir mes dossiers" />
      ) : dossier ? (
        <div className="space-y-6">
          {conflictBanner ? (
            <div className="space-y-2">
              <InlineFeedback
                tone="warning"
                title="Conflit de révision (409)"
                message={conflictBanner}
              />
              <Button variant="outline" size="sm" onClick={load}>
                Recharger le dossier
              </Button>
            </div>
          ) : null}

          <SurfaceCard>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C5170]">
                  <span className="font-mono font-semibold text-[#25005B]">{dossier.reference}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">IMEI {dossier.deviceImei}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dossier.intakeLocation}</span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-[#25005B]">{dossier.title}</h2>
                <p className="mt-1.5 text-sm text-[#5C5170] leading-relaxed max-w-3xl">
                  {dossier.description}
                </p>
                {dossier.assignedTechnicianName ? (
                  <p className="mt-3 text-xs text-[#7A6E8F]">
                    Technicien assigné :{' '}
                    <span className="font-medium text-[#0D0920]">
                      {dossier.assignedTechnicianName}
                    </span>
                  </p>
                ) : null}
              </div>
              <StatusLabel
                label={DOSSIER_STATUS_META[dossier.status].label}
                tone={DOSSIER_STATUS_META[dossier.status].tone}
              />
            </div>
          </SurfaceCard>

          {dossier.clientStatus ? (
            <SurfaceCard tinted>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6D00D9]">Prochaine action</p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#25005B]">{dossier.clientStatus.label}</h2>
                  <p className="mt-1 text-sm text-[#5C5170]">{CLIENT_NEXT_ACTION_LABELS[dossier.clientStatus.nextAction] ?? dossier.clientStatus.nextAction}</p>
                </div>
                {dossier.clientStatus.nextAction === 'DECIDE_QUOTE' ? <Button variant="primary" onClick={() => setTab('quotes')}>Voir le devis</Button> : null}
              </div>
            </SurfaceCard>
          ) : null}

          {dossier.status === 'DELIVERED' ? (
            <SurfaceCard tinted className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div><p className="text-sm font-bold text-[#25005B]">Votre intervention est terminée</p><p className="mt-1 text-xs text-[#5C5170]">Partagez votre expérience ou ouvrez un SAV si un problème persiste.</p></div>
              <div className="flex flex-wrap gap-2"><Link href={`/feedback/${dossier.id}`}><Button variant="primary" iconLeft={<Star className="w-4 h-4" />}>Donner mon avis</Button></Link><Link href="/warranty"><Button variant="outline">Garantie / SAV</Button></Link></div>
            </SurfaceCard>
          ) : null}

          <div className="flex items-center gap-1 p-1 bg-[#F7ECFF] rounded-xl w-fit overflow-x-auto max-w-full">
            {[
              { id: 'overview', label: 'Chronologie & actions' },
              { id: 'diagnostics', label: `Diagnostics (${dossier.diagnostics.length})` },
              { id: 'quotes', label: `Devis (${dossier.quotes.length})` },
              { id: 'evidences', label: `Preuves (${dossier.evidences.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === item.id
                    ? 'bg-white text-[#25005B] shadow-sm font-semibold'
                    : 'text-[#5C5170] hover:text-[#25005B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'overview' ? (
            <DossierTimeline
              dossier={dossier}
              onTransition={handleTransition}
              busyAction={busyAction}
            />
          ) : null}

          {tab === 'diagnostics' ? (
            <div className="space-y-4">
              {dossier.diagnostics.length === 0 ? (
                <SurfaceCard className="py-10 text-center text-sm text-[#5C5170]">
                  Aucun diagnostic publié pour ce dossier pour le moment.
                </SurfaceCard>
              ) : (
                dossier.diagnostics.map((diag) => (
                  <SurfaceCard key={diag.id} tinted={diag.isCurrent}>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DEF2]">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#25005B]">
                        <Stethoscope className="w-4 h-4 text-[#6D00D9]" aria-hidden="true" />
                        <span>
                          Diagnostic version {diag.version}
                          {diag.isCurrent ? ' (version active)' : ''}
                        </span>
                      </div>
                      <span className="text-xs text-[#7A6E8F] tabular-nums">
                        {diag.authorName} · {formatDateFr(diag.createdAt, true)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold text-[#0D0920]">{diag.summary}</p>
                    <ul className="mt-3 space-y-1.5 list-disc list-inside text-sm text-[#5C5170]">
                      {diag.technicalFindings.map((finding, idx) => (
                        <li key={idx}>{finding}</li>
                      ))}
                    </ul>
                    <p className="mt-4 text-xs text-[#4B405E]">
                      Action recommandée : <span className="font-medium">{diag.recommendedAction}</span>{' '}
                      · Durée estimée : {diag.estimatedDurationHours} h
                    </p>
                  </SurfaceCard>
                ))
              )}
            </div>
          ) : null}

          {tab === 'quotes' ? (
            <div className="space-y-4">
              {dossier.quotes.length === 0 ? (
                <SurfaceCard className="py-10 text-center text-sm text-[#5C5170]">
                  Aucun devis en USD n’a encore été publié pour ce dossier.
                </SurfaceCard>
              ) : (
                dossier.quotes.map((quote) => (
                  <QuoteCard
                    key={quote.id}
                    quote={quote}
                    showDossierLink={false}
                    onDecide={handleQuoteDecision}
                    onReload={load}
                  />
                ))
              )}
            </div>
          ) : null}

          {tab === 'evidences' ? (
            <SurfaceCard className="p-0 overflow-hidden">
              {dossier.evidences.length === 0 ? (
                <p className="p-10 text-center text-sm text-[#5C5170]">
                  Aucune pièce jointe ou photo de preuve n’a été ajoutée.
                </p>
              ) : (
                dossier.evidences.map((evi, idx) => {
                  const scanMeta = SCAN_STATUS_META[evi.scanStatus];
                  return (
                    <div
                      key={evi.id}
                      className={`p-5 flex flex-wrap items-center justify-between gap-3 ${
                        idx < dossier.evidences.length - 1 ? 'border-b border-[#F2EAF8]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Paperclip className="w-4 h-4 text-[#6D00D9] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0D0920] truncate">
                            {evi.fileName}
                          </p>
                          <p className="text-xs text-[#7A6E8F]">
                            {evi.caption ? `${evi.caption} · ` : ''}
                            {formatBytes(evi.sizeBytes)} · {evi.uploadedBy} ·{' '}
                            {formatDateFr(evi.uploadedAt)}
                          </p>
                        </div>
                      </div>
                      <StatusLabel label={scanMeta.label} tone={scanMeta.tone} />
                    </div>
                  );
                })
              )}
            </SurfaceCard>
          ) : null}
        </div>
      ) : null}
    </AppShell>
  );
}
