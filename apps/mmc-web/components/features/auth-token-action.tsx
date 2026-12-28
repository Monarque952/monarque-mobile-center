'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, LoaderCircle } from 'lucide-react';
import { authApi } from '@/lib/api/client';
import { ApiClientError } from '@/lib/types/openapi-v1';
import { BrandLogo, Button, FieldLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { InlineFeedback } from '@/components/ui/state-views';

export function AuthTokenAction({ mode }: { mode: 'verify' | 'reset' }) {
  const [token, setToken] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('token')?.trim() ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(mode === 'verify');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const value = token;
    if (mode !== 'verify' || !value) {
      void Promise.resolve().then(() => {
        setBusy(false);
        if (mode === 'verify' && !value) setFeedback({ tone: 'error', message: 'Le lien de vérification est incomplet.' });
      });
      return;
    }
    void authApi.confirmEmailVerification(value)
      .then(() => setFeedback({ tone: 'success', message: 'Votre adresse e-mail est vérifiée. Vous pouvez maintenant vous connecter.' }))
      .catch((error) => setFeedback({ tone: 'error', message: error instanceof ApiClientError ? error.message : 'Le lien de vérification est invalide ou expiré.' }))
      .finally(() => setBusy(false));
  }, [mode, token]);

  const submitReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await authApi.confirmPasswordReset(token, password);
      setFeedback({ tone: 'success', message: 'Votre mot de passe a été réinitialisé. Vous pouvez vous connecter.' });
    } catch (error) {
      setFeedback({ tone: 'error', message: error instanceof ApiClientError ? error.message : 'Impossible de réinitialiser le mot de passe.' });
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'verify' ? 'Vérification de l’adresse e-mail' : 'Réinitialisation du mot de passe';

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
          {busy ? <div className="flex items-center gap-2 text-sm text-[#5C5170]" role="status"><LoaderCircle className="h-4 w-4 animate-spin text-[#6D00D9]" /> Traitement en cours…</div> : null}
          {feedback ? <InlineFeedback tone={feedback.tone} title={feedback.tone === 'success' ? 'Action confirmée' : 'Action impossible'} message={feedback.message} /> : null}
          {mode === 'reset' ? (
            <form onSubmit={submitReset} className="space-y-4" noValidate>
              <div><FieldLabel htmlFor="reset-token" required>Token reçu par e-mail</FieldLabel><TextInput id="reset-token" required minLength={32} value={token} onChange={(event) => setToken(event.target.value)} placeholder="Token à usage unique" /></div>
              <div><FieldLabel htmlFor="reset-password" required>Nouveau mot de passe</FieldLabel><TextInput id="reset-password" type="password" required minLength={12} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="12 caractères minimum" /></div>
              <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full" iconLeft={<CheckCircle2 className="h-4 w-4" />}>Réinitialiser le mot de passe</Button>
            </form>
          ) : null}
          {!busy && feedback?.tone === 'success' ? <Link href="/login" className="block text-center text-sm font-semibold text-[#6D00D9] hover:underline">Se connecter</Link> : null}
        </SurfaceCard>
      </div>
    </main>
  );
}
