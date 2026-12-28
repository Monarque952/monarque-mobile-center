'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { authApi } from '@/lib/api/client';
import { ApiClientError } from '@/lib/types/openapi-v1';
import { BrandLogo, Button, FieldLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { InlineFeedback } from '@/components/ui/state-views';

type Action = 'verify-request' | 'verify-confirm' | 'reset-request' | 'reset-confirm';

const ACTIONS: Array<{ id: Action; label: string }> = [
  { id: 'verify-request', label: 'Recevoir un lien de vérification' },
  { id: 'verify-confirm', label: 'Confirmer avec un token' },
  { id: 'reset-request', label: 'Demander la réinitialisation' },
  { id: 'reset-confirm', label: 'Définir un nouveau mot de passe' },
];

export default function AuthActionsPage() {
  const [action, setAction] = useState<Action>('verify-request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      if (action === 'verify-request') await authApi.requestEmailVerification(email.trim());
      if (action === 'verify-confirm') await authApi.confirmEmailVerification(token.trim());
      if (action === 'reset-request') await authApi.requestPasswordReset(email.trim());
      if (action === 'reset-confirm') await authApi.confirmPasswordReset(token.trim(), password);
      setFeedback({ tone: 'success', message: action.endsWith('request') ? 'La demande a été enregistrée. Consultez votre e-mail.' : 'L’action a été confirmée avec succès.' });
    } catch (error) {
      setFeedback({ tone: 'error', message: error instanceof ApiClientError ? error.message : 'Impossible de traiter cette demande.' });
    } finally {
      setBusy(false);
    }
  };

  const needsEmail = action.endsWith('request');
  const needsPassword = action === 'reset-confirm';
  const title = action.startsWith('verify') ? 'Vérifier votre adresse e-mail' : 'Réinitialiser votre mot de passe';

  return (
    <main className="min-h-screen bg-brand-soft px-4 py-8 sm:px-8">
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <header className="flex items-center justify-between">
          <BrandLogo href="/login" />
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25005B] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Retour à la connexion
          </Link>
        </header>
        <SurfaceCard className="space-y-6 p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold text-[#6D00D9]">Sécurité du compte</p>
            <h1 className="mt-1 text-2xl font-extrabold text-[#25005B]">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Les tokens sont à usage unique, expirants et traités exclusivement par l’API MMC.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {ACTIONS.map((item) => (
              <button key={item.id} type="button" onClick={() => { setAction(item.id); setFeedback(null); }} className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${action === item.id ? 'border-[#6D00D9] bg-[#F7ECFF] text-[#25005B]' : 'border-[#E8DEF2] text-[#5C5170] hover:bg-[#FBF8FE]'}`}>
                {item.label}
              </button>
            ))}
          </div>
          {feedback ? <InlineFeedback tone={feedback.tone} title={feedback.tone === 'success' ? 'Demande traitée' : 'Action impossible'} message={feedback.message} /> : null}
          <form onSubmit={submit} className="space-y-4" noValidate>
            {needsEmail ? (
              <div><FieldLabel htmlFor="auth-action-email" required>Adresse e-mail</FieldLabel><TextInput id="auth-action-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nom@exemple.cd" /></div>
            ) : (
              <div><FieldLabel htmlFor="auth-action-token" required>Token reçu par e-mail</FieldLabel><TextInput id="auth-action-token" required minLength={32} value={token} onChange={(event) => setToken(event.target.value)} placeholder="Token à usage unique" /></div>
            )}
            {needsPassword ? <div><FieldLabel htmlFor="auth-action-password" required>Nouveau mot de passe</FieldLabel><TextInput id="auth-action-password" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="12 caractères minimum" /></div> : null}
            <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full" iconLeft={<CheckCircle2 className="h-4 w-4" />}>Traiter la demande</Button>
          </form>
        </SurfaceCard>
      </div>
    </main>
  );
}
