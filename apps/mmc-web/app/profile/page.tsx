'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { authApi, profileApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import type { SessionUser } from '@/lib/types/openapi-v1';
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
  const { scenarioTick, updateSessionUser, announce } = useApp();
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await authApi.getSession();
      setProfile(session);
      setFullName(session.fullName);
      setPhone(session.phone);
      setCity(session.city);
      setAddress(session.address ?? '');
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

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
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-[#25005B] truncate">{profile.fullName}</h2>
                  <p className="text-xs text-[#5C5170] mt-0.5">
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
                <div className="mt-5">
                  <InlineFeedback
                    tone={saveFeedback.tone}
                    title={saveFeedback.title}
                    message={saveFeedback.message}
                  />
                </div>
              ) : null}

              <form onSubmit={handleSave} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div className="sm:col-span-2 flex justify-end pt-2">
                  <Button type="submit" variant="primary" loading={saving}>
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
