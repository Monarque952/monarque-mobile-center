'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Star } from 'lucide-react';
import { engagementApi } from '@/lib/api/client';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, SurfaceCard, TextArea } from '@/components/ui/primitives';
import { InlineFeedback, LoadingGrid } from '@/components/ui/state-views';

export default function FeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  const [caseId, setCaseId] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void params.then(({ id }) => { setCaseId(id); engagementApi.getFeedback(id).then((existing) => { if (existing) { setRating(existing.rating); setComment(existing.comment ?? ''); setSent(true); } }).catch((err) => setError(err instanceof Error ? err.message : 'Impossible de charger cet avis.')).finally(() => setLoading(false)); }); }, [params]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (rating < 1) { setError('Choisissez une note de 1 à 5.'); return; }
    setBusy(true); setError(null);
    try { await engagementApi.createFeedback(caseId, { rating, comment: comment.trim() || undefined }); setSent(true); }
    catch (err) { setError(err instanceof Error ? err.message : 'L’avis n’a pas pu être enregistré.'); }
    finally { setBusy(false); }
  }

  return <AppShell mode="client" title="Votre avis" subtitle="Votre retour aide MMC à améliorer ses interventions.">
    {loading ? <LoadingGrid rows={1} /> : <div className="max-w-xl mx-auto"><SurfaceCard>{sent ? <div className="text-center py-8"><Star className="mx-auto w-9 h-9 text-[#F59E0B] fill-current" /><h2 className="mt-4 text-xl font-bold text-[#25005B]">Merci pour votre retour</h2><p className="mt-2 text-sm text-[#5C5170]">Votre avis est enregistré une seule fois pour cette intervention.</p><Link href="/interventions"><Button className="mt-6" variant="primary">Retour à mes demandes</Button></Link></div> : <form onSubmit={submit} className="space-y-5"><h2 className="text-lg font-bold text-[#25005B]">Comment s’est passée l’intervention ?</h2>{error ? <InlineFeedback tone="error" title="Vérification requise" message={error} /> : null}<div><FieldLabel htmlFor="feedback-rating" required>Votre note</FieldLabel><div id="feedback-rating" className="flex gap-2" role="radiogroup" aria-label="Note de 1 à 5">{[1,2,3,4,5].map((value) => <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} étoile${value > 1 ? 's' : ''}`} aria-pressed={rating === value} className="p-1 cursor-pointer"><Star className={`w-7 h-7 ${value <= rating ? 'text-[#F59E0B] fill-current' : 'text-[#CDBDDA]'}`} /></button>)}</div></div><div><FieldLabel htmlFor="feedback-comment">Un commentaire (facultatif)</FieldLabel><TextArea id="feedback-comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Ce qui vous a plu ou ce que nous pouvons améliorer..." /></div><div className="flex flex-wrap justify-between gap-3"><Link href="/interventions"><Button type="button" variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>Retour</Button></Link><Button type="submit" variant="primary" loading={busy}>Envoyer mon avis</Button></div></form>}</SurfaceCard></div>}
  </AppShell>;
}
