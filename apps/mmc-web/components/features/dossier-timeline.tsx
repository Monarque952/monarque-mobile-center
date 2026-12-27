'use client';

import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import type { AllowedTransition, DossierRecord } from '@/lib/types/openapi-v1';
import { DOSSIER_STATUS_META } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { Button, ConfirmModal, StatusLabel, SurfaceCard } from '@/components/ui/primitives';

export function DossierTimeline({
  dossier,
  onTransition,
  busyAction,
}: {
  dossier: DossierRecord;
  onTransition?: (transition: AllowedTransition) => Promise<void>;
  busyAction?: string | null;
}) {
  const [confirmTarget, setConfirmTarget] = useState<AllowedTransition | null>(null);

  const handleTrigger = async (transition: AllowedTransition) => {
    if (!onTransition) return;
    if (transition.requiresConfirmation) {
      setConfirmTarget(transition);
      return;
    }
    await onTransition(transition);
  };

  return (
    <div className="space-y-6">
      <SurfaceCard>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-bold text-[#25005B]">Chronologie du dossier</h2>
            <p className="text-xs text-[#5C5170] mt-0.5 tabular-nums">
              Révision actuelle : v{dossier.revision} · Mis à jour le {formatDateFr(dossier.updatedAt, true)}
            </p>
          </div>
          <StatusLabel
            label={DOSSIER_STATUS_META[dossier.status].label}
            tone={DOSSIER_STATUS_META[dossier.status].tone}
          />
        </div>

        <ol className="relative space-y-5">
          {dossier.timeline.map((event, index) => {
            const isLast = index === dossier.timeline.length - 1;
            const meta = DOSSIER_STATUS_META[event.status];
            return (
              <li key={event.id} className="relative flex gap-4">
                <div className="flex flex-col items-center">
                  <span
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                      isLast
                        ? 'bg-[#F7ECFF] border-[#6D00D9] text-[#6D00D9]'
                        : 'bg-white border-[#E8DEF2] text-[#7A6E8F]'
                    }`}
                  >
                    {isLast ? <Clock className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  </span>
                  {!isLast ? <span aria-hidden="true" className="w-px flex-1 bg-[#E8DEF2] my-1.5" /> : null}
                </div>
                <div className="pb-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-[#0D0920]">{event.title}</h3>
                    <span className="text-xs text-[#7A6E8F] tabular-nums whitespace-nowrap">
                      {formatDateFr(event.createdAt, true)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#5C5170] leading-relaxed">{event.description}</p>
                  <p className="mt-1 text-xs text-[#7A6E8F]">
                    {event.actorName} · {meta.label}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </SurfaceCard>

      {dossier.allowedTransitions.length > 0 && onTransition ? (
        <SurfaceCard tinted>
          <h3 className="text-sm font-bold text-[#25005B]">
            Actions autorisées par le serveur
          </h3>
          <p className="text-xs text-[#5C5170] mt-1 leading-relaxed">
            Seules les transitions validées par l’API /v1 pour votre rôle et la révision v{dossier.revision} sont affichées.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {dossier.allowedTransitions.map((transition) => (
              <Button
                key={transition.action}
                variant={transition.variant === 'danger' ? 'danger' : transition.variant === 'primary' ? 'primary' : 'outline'}
                loading={busyAction === transition.action}
                onClick={() => handleTrigger(transition)}
                iconRight={<ArrowRight className="w-4 h-4" />}
              >
                {transition.label}
              </Button>
            ))}
          </div>
        </SurfaceCard>
      ) : null}

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={confirmTarget?.label ?? 'Confirmer la transition'}
        description={
          confirmTarget?.confirmationText ??
          'Cette opération mettra à jour l’état officiel du dossier côté serveur.'
        }
        confirmLabel={confirmTarget?.label ?? 'Confirmer'}
        variant={confirmTarget?.variant === 'danger' ? 'danger' : 'primary'}
        loading={Boolean(busyAction)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={async () => {
          if (!confirmTarget) return;
          const target = confirmTarget;
          setConfirmTarget(null);
          await onTransition?.(target);
        }}
      />
    </div>
  );
}
