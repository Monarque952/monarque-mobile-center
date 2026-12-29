'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, ShieldCheck, Trash2 } from 'lucide-react';
import { authApi, profileApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import type { ActiveSession, NotificationPreferences, SessionUser } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import {
  AvatarMonogram,
  Button,
  ConfirmModal,
  FieldLabel,
  StatusLabel,
  SurfaceCard,
  TextInput,
} from '@/components/ui/primitives';
import { ApiErrorView, InlineFeedback, LoadingGrid } from '@/components/ui/state-views';

export default function ProfilePage() {
  const { scenarioTick, updateSessionUser, announce, signOut } = useApp();
  const [profile, setProfile] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    tone: 'success' | 'error';
    title: string;
    message?: string;
  } | null>(null);

  const [closeOpen, setCloseOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [closing, setClosing] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [securityLoading, setSecurityLoading] = useState(true);
  const [securityBusy, setSecurityBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [session, nextPreferences, nextSessions] = await Promise.all([
        authApi.getSession(),
        profileApi.getPreferences(),
        profileApi.listSessions(),
      ]);
      setProfile(session);
      setFullName(session.fullName);
      setPhone(session.phone);
      setCity(session.city);
      setAddress(session.address ?? '');
      setPreferences(nextPreferences);
      setSessions(nextSessions);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
      setSecurityLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const updatePreference = async (key: 'inAppEnabled' | 'emailEnabled' | 'whatsappEnabled', value: boolean) => {
    if (!preferences) return;
    setSecurityBusy(`preference-${key}`);
    try {
      const updated = await profileApi.updatePreferences({ [key]: value });
      setPreferences(updated);
      announce({ tone: 'success', title: 'Préférence enregistrée' });
    } catch (err) {
      announce({ tone: 'error', title: 'Préférence non enregistrée', description: err instanceof Error ? err.message : 'Erreur serveur.' });
    } finally {
      setSecurityBusy(null);
    }
  };

  const revokeSession = async (sessionId: string) => {
    setSecurityBusy(`session-${sessionId}`);
    try {
      await profileApi.revokeSession(sessionId);
      setSessions((current) => current.filter((session) => session.id !== sessionId));
      announce({ tone: 'success', title: 'Session révoquée' });
    } catch (err) {
      announce({ tone: 'error', title: 'Session non révoquée', description: err instanceof Error ? err.message : 'Erreur serveur.' });
    } finally {
      setSecurityBusy(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveFeedback(null);
    if (fullName.trim().length < 2) {
      setSaveFeedback({
        tone: 'error',
        title: 'Nom complet requis',
        message: 'Veuillez renseigner au moins 2 caractères.',
      });
      return;
    }
    setSaving(true);
    try {
      const updated = await profileApi.update({
        fullName,
        phone,
        city,
        address,
      });
      setProfile(updated);
      updateSessionUser(updated);
      setSaveFeedback({
        tone: 'success',
        title: 'Profil mis à jour',
        message: 'Vos coordonnées ont été enregistrées.',
      });
      announce({ tone: 'success', title: 'Profil enregistré' });
    } catch (err) {
      setSaveFeedback({
        tone: 'error',
        title: 'Échec de l’enregistrement',
        message: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCloseAccount = async () => {
    if (confirmText.trim().toUpperCase() !== 'CLOTURER') return;
    setClosing(true);
    try {
      await profileApi.closeAccount(confirmText);
      setCloseOpen(false);
      setConfirmText('');
      announce({
        tone: 'info',
        title: 'Demande de clôture enregistrée',
        description: 'Votre session est désormais marquée comme clôturée.',
      });
      await load();
    } catch (err) {
      setCloseOpen(false);
      setSaveFeedback({
        tone: 'error',
        title: 'Impossible de clôturer le compte',
        message: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setClosing(false);
    }
  };

  return (
    <AppShell
      mode="client"
      title="Mon profil"
      subtitle="Consultez vos coordonnées, vos permissions renvoyées par l’API et la gestion de votre compte."
    >
      {loading ? (
        <LoadingGrid rows={2} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : profile ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <SurfaceCard>
              <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-[#F2EAF8]">
                <AvatarMonogram name={profile.fullName} size="lg" />
                <div className="min-w-0 flex-[1_1_12rem]">
                  <h2 className="text-lg font-bold text-[#25005B] truncate">{profile.fullName}</h2>
                  <p className="text-xs text-[#5C5170] mt-0.5 break-all sm:break-normal">
                    {profile.email} · {ROLE_LABELS[profile.role]}
                  </p>
                  <p className="text-[11px] text-[#7A6E8F] mt-1 tabular-nums">
                    Compte créé le {formatDateFr(profile.createdAt)}
                  </p>
                </div>
                <StatusLabel
                  label={
                    profile.accountStatus === 'active'
                      ? 'Compte actif'
                      : profile.accountStatus === 'suspended'
                        ? 'Suspendu'
                        : 'Clôturé'
                  }
                  tone={
                    profile.accountStatus === 'active'
                      ? 'success'
                      : profile.accountStatus === 'suspended'
                        ? 'danger'
                        : 'neutral'
                  }
                />
              </div>

              {saveFeedback ? (
                <div id="profile-save-feedback" className="mt-5" role="status" aria-live="polite">
                  <InlineFeedback
                    tone={saveFeedback.tone}
                    title={saveFeedback.title}
                    message={saveFeedback.message}
                  />
                </div>
              ) : null}

              <form onSubmit={handleSave} aria-describedby={saveFeedback ? 'profile-save-feedback' : undefined} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="prof-name" required>
                    Nom complet
                  </FieldLabel>
                  <TextInput
                    id="prof-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-phone" required>
                    Téléphone
                  </FieldLabel>
                  <TextInput
                    id="prof-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+243 ..."
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="prof-city" required>
                    Ville / Commune
                  </FieldLabel>
                  <TextInput
                    id="prof-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="prof-address">Adresse de contact (facultatif)</FieldLabel>
                  <TextInput
                    id="prof-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2 flex justify-stretch sm:justify-end pt-2">
                  <Button type="submit" variant="primary" loading={saving} className="w-full sm:w-auto">
                    Enregistrer les modifications
                  </Button>
                </div>
              </form>
            </SurfaceCard>

            <SurfaceCard className="border-[#FECDD3] bg-[#FFF1F2]/35">
              <h3 className="text-base font-bold text-[#881337]">Clôture du compte</h3>
              <p className="mt-1.5 text-sm text-[#5C5170] leading-relaxed">
                La clôture désactive définitivement votre accès au portail. Les dossiers déjà facturés
                ou soumis à une obligation légale de traçabilité restent archivés côté serveur.
              </p>
              <div className="mt-4">
                <Button
                  variant="danger"
                  onClick={() => setCloseOpen(true)}
                  iconLeft={<Trash2 className="w-4 h-4" />}
                  disabled={profile.accountStatus === 'closed'}
                >
                  Clôturer mon compte
                </Button>
              </div>
            </SurfaceCard>
          </div>

          <div className="space-y-4">
            {preferences ? (
              <SurfaceCard tinted>
                <div className="flex items-center gap-2 text-[#25005B] mb-2">
                  <Bell className="w-4 h-4 text-[#008A96]" aria-hidden="true" />
                  <h3 className="text-sm font-bold">Préférences de notification</h3>
                </div>
                <p className="text-xs text-[#5C5170] leading-relaxed mb-3">Ces choix sont enregistrés par l’API et ne contiennent aucun secret dans le navigateur.</p>
                <div className="space-y-2.5 text-sm text-[#4B405E]">
                  {([
                    ['inAppEnabled', 'Notifications dans l’application'],
                    ['emailEnabled', 'Notifications par email'],
                    ['whatsappEnabled', 'Notifications WhatsApp'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-3 rounded-xl border border-[#E8DEF2] bg-white px-3 py-2.5">
                      <input type="checkbox" checked={preferences[key]} disabled={key === 'whatsappEnabled' || securityBusy !== null} onChange={(event) => void updatePreference(key, event.target.checked)} />
                      <span>{label}{key === 'whatsappEnabled' ? <span className="block text-[11px] text-[#7A6E8F]">Activable lorsque le canal WhatsApp sera officiellement ouvert.</span> : null}</span>
                    </label>
                  ))}
                </div>
              </SurfaceCard>
            ) : null}
            <SurfaceCard>
              <div className="flex items-center justify-between gap-3 mb-2">
                <div><h3 className="text-sm font-bold text-[#25005B]">Sessions actives</h3><p className="text-xs text-[#5C5170] mt-1">Révoquez une session depuis le serveur. Les mots de passe et cookies restent hors de cette page.</p></div>
                {securityLoading ? <span className="text-xs text-[#7A6E8F]">Chargement…</span> : null}
              </div>
              {!securityLoading && sessions.length === 0 ? <p className="text-xs text-[#7A6E8F]">Aucune autre session active n’est retournée.</p> : null}
              <div className="space-y-2">
                {sessions.map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DEF2] bg-[#FBF8FE] px-3 py-2.5"><div className="text-xs text-[#5C5170]"><p className="font-semibold text-[#25005B]">Session ouverte le {formatDateFr(session.createdAt, true)}</p><p>Dernière activité : {formatDateFr(session.lastSeenAt, true)} · expire le {formatDateFr(session.expiresAt, true)}</p></div><Button size="sm" variant="danger" loading={securityBusy === `session-${session.id}`} onClick={() => void revokeSession(session.id)}>Révoquer</Button></div>)}
              </div>
              <Button className="mt-3" size="sm" variant="outline" onClick={() => void signOut()}>Se déconnecter de cet appareil</Button>
            </SurfaceCard>
            <SurfaceCard>
              <h3 className="text-sm font-bold text-[#25005B]">Aide et informations</h3>
              <div className="mt-3 flex flex-wrap gap-3 text-sm"><a className="text-[#6D00D9] underline" href="/help">Centre d’aide</a><a className="text-[#6D00D9] underline" href="/privacy">Confidentialité</a><a className="text-[#6D00D9] underline" href="/terms">Conditions d’utilisation</a></div>
            </SurfaceCard>
            {profile.permissions && profile.permissions.length > 0 ? (
              <SurfaceCard tinted>
                <div className="flex items-center gap-2 text-[#25005B] mb-2">
                  <ShieldCheck className="w-4 h-4 text-[#008A96]" aria-hidden="true" />
                  <h3 className="text-sm font-bold">Permissions actives</h3>
                </div>
                <p className="text-xs text-[#5C5170] leading-relaxed mb-3">
                  Liste renvoyée exclusivement par l’API /v1/me/permissions. Aucune décision d’accès n’est calculée côté navigateur.
                </p>
                <ul className="space-y-1.5 font-mono text-[11px] text-[#25005B]">
                  {profile.permissions.map((perm) => (
                    <li
                      key={perm}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E8DEF2]"
                    >
                      {perm}
                    </li>
                  ))}
                </ul>
              </SurfaceCard>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={closeOpen}
        title="Confirmer la clôture définitive du compte"
        description="Cette action révoquera votre session active. Pour confirmer explicitement, saisissez CLOTURER ci-dessous."
        confirmLabel="Confirmer la clôture"
        variant="danger"
        loading={closing}
        onClose={() => {
          setCloseOpen(false);
          setConfirmText('');
        }}
        onConfirm={handleCloseAccount}
      >
        <FieldLabel htmlFor="confirm-close-input" required>
          Tapez CLOTURER
        </FieldLabel>
        <TextInput
          id="confirm-close-input"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="CLOTURER"
        />
      </ConfirmModal>
    </AppShell>
  );
}
