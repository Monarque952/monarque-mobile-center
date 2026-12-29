'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, PhoneCall } from 'lucide-react';
import { engagementApi } from '@/lib/api/client';
import type { CallbackRequestRecord } from '@/lib/types/openapi-v1';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, SelectInput, SurfaceCard, TextArea } from '@/components/ui/primitives';
import { InlineFeedback } from '@/components/ui/state-views';

export default function CallbackPage() {
  const [reason, setReason] = useState('');
  const [channel, setChannel] = useState<'PHONE' | 'EMAIL'>('PHONE');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<CallbackRequestRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  async function loadRequests() {
    try { setRequests(await engagementApi.listCallbacks()); } catch { /* the submission surface remains usable */ } finally { setLoadingRequests(false); }
  }

  React.useEffect(() => {
    const timer = window.setTimeout(() => { void loadRequests(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 10) { setError('Décrivez votre besoin en 10 caractères minimum.'); return; }
    setBusy(true); setError(null);
    try { const created = await engagementApi.createCallback({ reason: reason.trim(), preferredChannel: channel }); setRequests((current) => [created, ...current]); setSent(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'La demande n’a pas pu être transmise.'); }
    finally { setBusy(false); }
  }

  return <AppShell mode="client" title="Être rappelé" subtitle="L’équipe MMC vous recontactera avec les coordonnées de votre compte.">
    <div className="max-w-xl mx-auto space-y-5">
      <SurfaceCard>
        {sent ? <div className="text-center py-8"><PhoneCall className="mx-auto w-9 h-9 text-[#008A96]" /><h2 className="mt-4 text-xl font-bold text-[#25005B]">Demande transmise</h2><p className="mt-2 text-sm text-[#5C5170]">Votre demande de rappel est enregistrée. L’équipe MMC vous recontactera dans cet espace opérationnel.</p><Link href="/"><Button className="mt-6" variant="primary">Retour à l’accueil</Button></Link></div> : <form onSubmit={submit} className="space-y-5"><div><h2 className="text-lg font-bold text-[#25005B]">Parlons de votre besoin</h2><p className="mt-1 text-sm text-[#5C5170]">Vous n’avez pas besoin de recommencer une demande de service.</p></div>{error ? <InlineFeedback tone="error" title="Vérification requise" message={error} /> : null}<div><FieldLabel htmlFor="callback-channel" required>Canal préféré</FieldLabel><SelectInput id="callback-channel" value={channel} onChange={(event) => setChannel(event.target.value as 'PHONE' | 'EMAIL')}><option value="PHONE">Téléphone</option><option value="EMAIL">Email</option></SelectInput></div><div><FieldLabel htmlFor="callback-reason" required>Comment pouvons-nous vous aider ?</FieldLabel><TextArea id="callback-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex. Je souhaite comprendre le devis reçu..." /></div><div className="flex flex-wrap justify-between gap-3"><Link href="/"><Button type="button" variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>Retour</Button></Link><Button type="submit" variant="primary" loading={busy}>Demander un rappel</Button></div></form>}
      </SurfaceCard>
      {!loadingRequests && requests.length > 0 ? <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Suivi de vos demandes</h2><div className="mt-4 space-y-3">{requests.map((request) => <div key={request.id} className="rounded-xl border border-[#E8DEF2] bg-[#FBF8FE] p-3.5"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-[#25005B]">{request.preferredChannel === 'PHONE' ? 'Rappel téléphonique' : 'Réponse par email'}</span><span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#5C5170]">{request.status === 'OPEN' ? 'À traiter' : request.status === 'IN_PROGRESS' ? 'En cours' : request.status === 'COMPLETED' ? 'Terminée' : 'Annulée'}</span></div><p className="mt-1 text-xs text-[#5C5170]">{request.reason}</p><p className="mt-2 text-[11px] text-[#7A6E8F]">Créée le {formatDateFr(request.createdAt, true)}</p></div>)}</div></SurfaceCard> : null}
    </div>
  </AppShell>;
}
