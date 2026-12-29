'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, LayoutDashboard, Lock, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { authApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ApiClientError, type UserRole } from '@/lib/types/openapi-v1';
import { getApiModeLabel, shouldUseMocks } from '@/lib/api/config';
import {
  BrandLogo,
  Button,
  FieldLabel,
  SurfaceCard,
  TextInput,
} from '@/components/ui/primitives';
import { ApiErrorView, InlineFeedback } from '@/components/ui/state-views';

export default function LoginPage() {
  const router = useRouter();
  const { scenario, setRole, setScenario, updateSessionUser, announce } = useApp();
  const [email, setEmail] = useState('patrick.mukendi@example.cd');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<unknown>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');

  const apiInfo = getApiModeLabel();
  const demoMode = shouldUseMocks();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setAuthError(null);

    if (!email.trim() || !email.includes('@')) {
      setFieldError('Saisissez une adresse e-mail valide.');
      return;
    }
    if (!demoMode && password.length === 0) {
      setFieldError('Le mot de passe est obligatoire en mode API réel.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await authApi.login(email.trim(), demoMode ? password || 'demo-session' : password);
      updateSessionUser(user);
      announce({
        tone: 'success',
        title: 'Connexion réussie',
        description: `Bienvenue, ${user.fullName}.`,
      });
      router.push(user.role === 'client' ? '/' : '/admin');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'VALIDATION_ERROR') {
        setFieldError(err.fieldErrors?.[0]?.message ?? err.message);
      } else {
        setAuthError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);
    setAuthError(null);
    if (displayName.trim().length < 1 || !email.trim().includes('@') || password.length < 12) {
      setFieldError('Nom, e-mail valide et mot de passe de 12 caractères minimum requis.');
      return;
    }
    setSubmitting(true);
    try {
      await authApi.register({ displayName: displayName.trim(), email: email.trim(), password, phone: phone.trim() || undefined });
      announce({ tone: 'success', title: 'Inscription enregistrée', description: 'Vérifiez votre e-mail avant votre première connexion.' });
      setRegisterOpen(false);
      setPassword('');
    } catch (err) {
      setAuthError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const quickEnter = (role: UserRole, href: string) => {
    setScenario('nominal');
    setRole(role);
    router.push(href);
  };

  const sessionStateBlocked =
    scenario === '401' || scenario === 'suspended' || scenario === 'closed';

  return (
    <div className="min-h-screen bg-brand-soft flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 py-2">
        <BrandLogo href="/" />
        <Link
          href="/demo"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25005B] hover:underline whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#6D00D9]" aria-hidden="true" />
          <span>États /demo</span>
        </Link>
      </header>

      <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-center py-8">
        <div className="space-y-5">
          <p className="text-xs font-semibold text-[#6D00D9]">
            RDC · Services techniques smartphones
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#25005B]">
            Votre espace MonarQue Mobile Center
          </h1>
          <p className="text-sm sm:text-base text-[#5C5170] leading-relaxed max-w-lg">
            Accédez à vos diagnostics détaillés, validez vos devis en USD, échangez avec
            nos équipes et suivez vos demandes de garantie ou SAV en toute transparence.
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C5170] pt-2">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#008A96]" aria-hidden="true" />
              <span>Session HttpOnly sécurisée côté API</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#25005B]" aria-hidden="true" />
              <span>Aucun secret stocké dans le navigateur</span>
            </span>
          </div>
        </div>

        <SurfaceCard className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-[#25005B]">{registerOpen ? 'Créer un compte' : 'Connexion'}</h2>
            <p className="text-xs text-[#5C5170] mt-1">{apiInfo.label}</p>
          </div>

          {sessionStateBlocked ? (
            <ApiErrorView
              error={
                new ApiClientError({
                  status: scenario === '401' ? 401 : 403,
                  code:
                    scenario === '401'
                      ? 'UNAUTHORIZED'
                      : scenario === 'suspended'
                        ? 'ACCOUNT_SUSPENDED'
                        : 'ACCOUNT_CLOSED',
                  message:
                    scenario === '401'
                      ? 'Votre session précédente a expiré. Identifiez-vous à nouveau.'
                      : scenario === 'suspended'
                        ? 'Ce compte est actuellement suspendu par l’administration.'
                        : 'Ce compte a été clôturé et ne peut plus ouvrir de session.',
                })
              }
              onRetry={() => setScenario('nominal')}
            />
          ) : null}

          {authError ? (
            <InlineFeedback
              tone="error"
              title="Échec d’authentification"
              message={
                authError instanceof Error
                  ? authError.message
                  : 'Impossible d’ouvrir la session.'
              }
            />
          ) : null}

          {registerOpen ? <form onSubmit={handleRegister} className="space-y-4" noValidate>
            <div>
              <FieldLabel htmlFor="register-name" required>Nom complet</FieldLabel>
              <TextInput id="register-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Votre nom complet" />
            </div>
            <div>
              <FieldLabel htmlFor="register-phone">Téléphone</FieldLabel>
              <TextInput id="register-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+243 ..." />
            </div>
            <div>
              <FieldLabel htmlFor="register-email" required>Adresse e-mail</FieldLabel>
              <TextInput id="register-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@exemple.cd" />
            </div>
            <div>
              <FieldLabel htmlFor="register-password" required>Mot de passe</FieldLabel>
              <TextInput id="register-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="12 caractères minimum" />
            </div>
            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">Créer mon compte</Button>
            <button type="button" onClick={() => { setRegisterOpen(false); setFieldError(null); setAuthError(null); }} className="w-full text-xs text-[#6D00D9] hover:underline">J’ai déjà un compte</button>
          </form> : <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div>
              <FieldLabel htmlFor="login-email" required>
                Adresse e-mail
              </FieldLabel>
              <TextInput
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                error={Boolean(fieldError)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldError(null);
                }}
                placeholder="nom@exemple.cd"
              />
              {fieldError ? (
                <p className="mt-1.5 text-xs text-[#BE123C]" role="alert">
                  {fieldError}
                </p>
              ) : null}
            </div>

            <div>
              <FieldLabel htmlFor="login-password">Mot de passe</FieldLabel>
              <TextInput
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={demoMode ? 'Mode démo : facultatif' : 'Votre mot de passe'}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
              iconRight={<ArrowRight className="w-4 h-4" />}
            >
              Se connecter
            </Button>
          </form>}

          {!registerOpen && !demoMode ? <div className="pt-5 border-t border-[#E8DEF2] space-y-2.5">
            <button type="button" onClick={() => { setRegisterOpen(true); setFieldError(null); setAuthError(null); }} className="text-xs font-semibold text-[#6D00D9] hover:underline">Créer un compte client</button>
          </div> : demoMode ? <div className="pt-5 border-t border-[#E8DEF2] space-y-2.5">
            <p className="text-xs font-medium text-[#5C5170]">Accès rapide démonstration</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button variant="outline" onClick={() => quickEnter('client', '/')}>
                Portail client
              </Button>
              <Button
                variant="outline"
                onClick={() => quickEnter('admin', '/admin')}
                iconLeft={<LayoutDashboard className="w-4 h-4" />}
              >
                Console interne
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 text-[11px] text-[#7A6E8F]">
              <span>Tester un état :</span>
              <button
                type="button"
                onClick={() => setScenario('401')}
                className="underline hover:text-[#25005B] cursor-pointer"
              >
                Session expirée
              </button>
              <button
                type="button"
                onClick={() => setScenario('suspended')}
                className="underline hover:text-[#25005B] cursor-pointer"
              >
                Suspendu
              </button>
              <button
                type="button"
                onClick={() => setScenario('closed')}
                className="underline hover:text-[#25005B] cursor-pointer"
              >
                Clôturé
              </button>
              <button
                type="button"
                onClick={() => setScenario('nominal')}
                className="underline hover:text-[#25005B] cursor-pointer"
              >
                Nominal
              </button>
            </div>
          </div> : (
            <p className="pt-5 border-t border-[#E8DEF2] text-xs leading-relaxed text-[#5C5170]">
              En mode API réel, utilisez les identifiants créés par l’inscription. La session est conservée dans un cookie HttpOnly et aucun secret n’est enregistré dans le navigateur.
              <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <Link href="/auth-actions" className="font-semibold text-[#6D00D9] hover:underline">Vérifier l’e-mail</Link>
                <Link href="/auth-actions" className="font-semibold text-[#6D00D9] hover:underline">Mot de passe oublié</Link>
              </span>
            </p>
          )}
        </SurfaceCard>
      </main>

      <footer className="max-w-5xl w-full mx-auto py-4 text-xs text-[#7A6E8F] flex flex-wrap justify-between gap-2">
        <span>MonarQue Mobile Center · Frontend client OpenAPI /v1</span>
        <span>Devis affichés dans la devise proposée</span>
      </footer>
    </div>
  );
}
