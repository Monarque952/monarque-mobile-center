'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, RefreshCw, X } from 'lucide-react';
import type { QuoteRevision } from '@/lib/types/openapi-v1';
import { ApiClientError } from '@/lib/types/openapi-v1';
import { QUOTE_STATUS_META } from '@/lib/labels';
import { formatDateFr, formatMoney } from '@/lib/design-tokens';
import { Button, ConfirmModal, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { InlineFeedback } from '@/components/ui/state-views';

export function QuoteCard({
  quote,
  onDecide,
  onReload,
  showDossierLink = true,
}: {
  quote: QuoteRevision;
  onDecide?: (quoteId: string, decision: 'ACCEPT' | 'DECLINE', expectedRevision: number) => Promise<void>;
  onReload?: () => void;
  showDossierLink?: boolean;
}) {
  const [modalAction, setModalAction] = useState<'ACCEPT' | 'DECLINE' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error' | 'warning';
    title: string;
    message?: string;
    conflict?: boolean;
  } | null>(null);

  const [nowMs] = useState<number>(() => new Date().getTime());
  const meta = QUOTE_STATUS_META[quote.status];
  const isExpired =
    quote.status === 'EXPIRED' ||
    (quote.status === 'PROPOSED' && new Date(quote.expiresAt).getTime() < nowMs);
  const canDecide = quote.status === 'PROPOSED' && !isExpired && Boolean(onDecide);

  const submitDecision = async () => {
    if (!modalAction || !onDecide) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await onDecide(quote.id, modalAction, quote.revision);
      setModalAction(null);
      setFeedback({
        tone: 'success',
        title: modalAction === 'ACCEPT' ? 'Devis accepté' : 'Devis refusé',
        message:
          modalAction === 'ACCEPT'
            ? 'La décision a été transmise à l’atelier pour démarrage de la réparation.'
            : 'Votre refus a été enregistré. L’équipe support prendra contact avec vous.',
      });
    } catch (err) {
      setModalAction(null);
      if (err instanceof ApiClientError && err.code === 'REVISION_CONFLICT') {
        setFeedback({
          tone: 'warning',
          title: 'Conflit de révision détecté (409)',
          message: err.message,
          conflict: true,
        });
      } else {
        setFeedback({
          tone: 'error',
          title: 'Impossible d’enregistrer votre décision',
          message: err instanceof Error ? err.message : 'Erreur serveur temporaire.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SurfaceCard className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#F2EAF8]">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C5170]">
            {showDossierLink ? (
              <Link
                href={`/interventions/${quote.dossierId}`}
                className="font-mono font-semibold text-[#25005B] hover:underline"
              >
                {quote.dossierReference}
              </Link>
            ) : (
              <span className="font-mono font-semibold text-[#25005B]">{quote.dossierReference}</span>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Révision {quote.revision}</span>
            <span aria-hidden="true">·</span>
            <span>Émis par {quote.authorName}</span>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-[#25005B] tabular-nums">
            Total : {formatMoney(quote.totalUsd, quote.currency)}
          </h3>
          <p className="mt-0.5 text-xs text-[#7A6E8F] tabular-nums">
            Devise : {quote.currency} · Expire le {formatDateFr(quote.expiresAt)}
          </p>
        </div>
        <StatusLabel label={isExpired ? 'Expiré' : meta.label} tone={isExpired ? 'neutral' : meta.tone} />
      </div>

      {feedback ? (
        <div className="space-y-2">
          <InlineFeedback tone={feedback.tone} title={feedback.title} message={feedback.message} />
          {feedback.conflict && onReload ? (
            <Button variant="outline" size="sm" onClick={onReload} iconLeft={<RefreshCw className="w-3.5 h-3.5" />}>
              Recharger la révision à jour
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[440px]">
          <thead>
            <tr className="border-b border-[#E8DEF2] text-left text-xs text-[#7A6E8F]">
              <th className="py-2 pr-3 font-medium">Désignation</th>
              <th className="py-2 px-3 font-medium text-right">Qté</th>
              <th className="py-2 px-3 font-medium text-right">P.U. (USD)</th>
              <th className="py-2 pl-3 font-medium text-right">Montant (USD)</th>
            </tr>
          </thead>
          <tbody>
            {quote.lineItems.map((line) => (
              <tr key={line.id} className="border-b last:border-b-0 border-[#F4ECFA]">
                <td className="py-3 pr-3 text-[#0D0920]">
                  <p className="font-medium">{line.label}</p>
                  <p className="text-xs text-[#7A6E8F] mt-0.5">{line.category.replace('_', ' ')}</p>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4B405E]">
                  {line.quantity}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-[#4B405E]">
                  {formatMoney(line.unitPriceUsd, quote.currency)}
                </td>
                <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-[#0D0920]">
                  {formatMoney(line.totalUsd, quote.currency)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-[#E8DEF2]">
              <td colSpan={3} className="pt-3 pr-3 text-right text-sm font-semibold text-[#5C5170]">
                Sous-total ({quote.currency})
              </td>
              <td className="pt-3 pl-3 text-right text-base font-mono font-bold tabular-nums text-[#25005B]">
                {formatMoney(quote.subtotalUsd, quote.currency)}
              </td>
            </tr>
            {quote.travelFee && quote.travelFee > 0 ? <tr>
              <td colSpan={3} className="pt-2 pr-3 text-right text-sm text-[#5C5170]">Déplacement ({quote.currency})</td>
              <td className="pt-2 pl-3 text-right text-sm font-mono tabular-nums text-[#0D0920]">{formatMoney(quote.travelFee, quote.currency)}</td>
            </tr> : null}
            <tr className="border-t border-[#E8DEF2]">
              <td colSpan={3} className="pt-2 pr-3 text-right text-sm font-semibold text-[#5C5170]">Total ({quote.currency})</td>
              <td className="pt-2 pl-3 text-right text-base font-mono font-bold tabular-nums text-[#25005B]">{formatMoney(quote.totalUsd, quote.currency)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {quote.terms ? <p className="text-xs text-[#5C5170] bg-[#FBF8FE] rounded-xl px-3.5 py-2.5 border border-[#E8DEF2]">Conditions : {quote.terms}</p> : null}

      {quote.decisionNote ? (
        <p className="text-xs text-[#5C5170] bg-[#FBF8FE] rounded-xl px-3.5 py-2.5 border border-[#E8DEF2]">
          Note : {quote.decisionNote}
        </p>
      ) : null}

      {canDecide ? (
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <Button
            variant="danger"
            onClick={() => setModalAction('DECLINE')}
            iconLeft={<X className="w-4 h-4" />}
          >
            Refuser ce devis
          </Button>
          <Button
            variant="primary"
            onClick={() => setModalAction('ACCEPT')}
            iconLeft={<Check className="w-4 h-4" />}
          >
            Accepter ({formatMoney(quote.totalUsd, quote.currency)})
          </Button>
        </div>
      ) : null}

      <ConfirmModal
        open={modalAction !== null}
        title={
          modalAction === 'ACCEPT'
            ? `Accepter le devis rév. ${quote.revision} (${formatMoney(quote.totalUsd, quote.currency)})`
            : `Refuser le devis rév. ${quote.revision}`
        }
        description={
          modalAction === 'ACCEPT'
            ? 'Aucun paiement en ligne n’est effectué ici. Votre accord autorise simplement l’atelier à démarrer l’intervention selon le tarif USD indiqué.'
            : 'Le refus sera transmis à l’équipe MonarQue Mobile Center. Vous pouvez préciser un commentaire.'
        }
        confirmLabel={modalAction === 'ACCEPT' ? 'Confirmer l’acceptation' : 'Confirmer le refus'}
        variant={modalAction === 'ACCEPT' ? 'primary' : 'danger'}
        loading={submitting}
        onClose={() => setModalAction(null)}
        onConfirm={submitDecision}
      >
      </ConfirmModal>
    </SurfaceCard>
  );
}
