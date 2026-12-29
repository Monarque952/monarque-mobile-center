'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, PhoneCall } from 'lucide-react';
import { engagementApi } from '@/lib/api/client';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, SelectInput, SurfaceCard, TextArea } from '@/components/ui/primitives';
import { InlineFeedback } from '@/components/ui/state-views';

export default function CallbackPage() {
  const [reason, setReason] = useState('');
  const [channel, setChannel] = useState<'PHONE' | 'EMAIL'>('PHONE');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 10) { setError('Décrivez votre besoin en 10 caractères minimum.'); return; }
    setBusy(true); setError(null);
    try { await engagementApi.createCallback({ reason: reason.trim(), preferredChannel: channel }); setSent(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'La demande n’a pas pu être transmise.'); }
    finally { setBusy(false); }
  }

  return <AppShell mode="client" title="Être rappelé" subtitle="L’équipe MMC vous recontactera avec les coordonnées de votre compte.">
    <div className="max-w-xl mx-auto">
      <SurfaceCard>
        {sent ? <div className="text-center py-8"><PhoneCall className="mx-auto w-9 h-9 text-[#008A96]" /><h2 className="mt-4 text-xl font-bold text-[#25005B]">Demande transmise</h2><p className="mt-2 text-sm text-[#5C5170]">Votre demande de rappel est enregistrée. L’équipe MMC vous recontactera dans cet espace opérationnel.</p><Link href="/"><Button className="mt-6" variant="primary">Retour à l’accueil</Button></Link></div> : <form onSubmit={submit} className="space-y-5"><div><h2 className="text-lg font-bold text-[#25005B]">Parlons de votre besoin</h2><p className="mt-1 text-sm text-[#5C5170]">Vous n’avez pas besoin de recommencer une demande de service.</p></div>{error ? <InlineFeedback tone="error" title="Vérification requise" message={error} /> : null}<div><FieldLabel htmlFor="callback-channel" required>Canal préféré</FieldLabel><SelectInput id="callback-channel" value={channel} onChange={(event) => setChannel(event.target.value as 'PHONE' | 'EMAIL')}><option value="PHONE">Téléphone</option><option value="EMAIL">Email</option></SelectInput></div><div><FieldLabel htmlFor="callback-reason" required>Comment pouvons-nous vous aider ?</FieldLabel><TextArea id="callback-reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ex. Je souhaite comprendre le devis reçu..." /></div><div className="flex flex-wrap justify-between gap-3"><Link href="/"><Button type="button" variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>Retour</Button></Link><Button type="submit" variant="primary" loading={busy}>Demander un rappel</Button></div></form>}
      </SurfaceCard>
    </div>
  </AppShell>;
}
