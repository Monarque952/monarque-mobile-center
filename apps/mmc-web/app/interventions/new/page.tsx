'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { devicesApi, dossiersApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import {
  ApiClientError,
  type DeviceRecord,
  type ServiceType,
} from '@/lib/types/openapi-v1';
import { SERVICE_TYPE_LABELS } from '@/lib/labels';
import { AppShell } from '@/components/shell/app-shell';
import {
  Button,
  FieldLabel,
  SelectInput,
  SurfaceCard,
  TextArea,
  TextInput,
} from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, InlineFeedback, LoadingGrid } from '@/components/ui/state-views';

const SERVICE_TYPES: ServiceType[] = [
  'REPAIR_HARDWARE',
  'DIAGNOSTIC',
  'SYSTEM_UPDATE',
  'AUTHORIZED_UNLOCK',
];

const INTAKE_LOCATIONS = [
  'Comptoir Kinshasa — Gombe',
  'Comptoir Kinshasa — Ngaliema',
  'Comptoir Lubumbashi — Centre',
];

export default function NewInterventionPage() {
  const router = useRouter();
  const { scenarioTick, announce } = useApp();
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [deviceId, setDeviceId] = useState('');
  const [serviceType, setServiceType] = useState<ServiceType>('REPAIR_HARDWARE');
  const [intakeLocation, setIntakeLocation] = useState(INTAKE_LOCATIONS[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await devicesApi.list();
      const active = list.filter((d) => !d.archived);
      setDevices(active);
      if (active.length > 0) setDeviceId(active[0].id);
    } catch (err) {
      setLoadError(err);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError(null);

    const errs: Record<string, string> = {};
    if (!deviceId) errs.deviceId = 'Sélectionnez un appareil actif.';
    if (title.trim().length < 6) errs.title = 'Saisissez un titre clair (6 caractères minimum).';
    if (description.trim().length < 15) {
      errs.description = 'Décrivez la panne ou le besoin (15 caractères minimum).';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const created = await dossiersApi.create({
        deviceId,
        serviceType,
        title,
        description,
        intakeLocation,
      });
      setCreatedId(created.id);
      announce({
        tone: 'success',
        title: 'Intervention créée',
        description: `Dossier ${created.reference} enregistré.`,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors) {
        const mapped: Record<string, string> = {};
        err.fieldErrors.forEach((f) => {
          mapped[f.field] = f.message;
        });
        setFieldErrors(mapped);
      }
      setSubmitError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="client"
      title="Nouvelle intervention"
      subtitle="Décrivez votre besoin pour ouvrir un dossier suivi par l’atelier MonarQue Mobile Center."
      action={
        <Link href="/interventions">
          <Button variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>
            Retour aux dossiers
          </Button>
        </Link>
      }
    >
      {loading ? (
        <LoadingGrid rows={2} />
      ) : loadError ? (
        <ApiErrorView error={loadError} onRetry={load} />
      ) : createdId ? (
        <SurfaceCard className="max-w-xl mx-auto text-center py-10 px-6 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-[#25005B]">Demande enregistrée avec succès</h2>
          <p className="text-sm text-[#5C5170] leading-relaxed">
            Votre dossier est maintenant visible dans votre espace. Après réception au comptoir,
            un diagnostic et un devis en USD vous seront transmis.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="primary" onClick={() => router.push(`/interventions/${createdId}`)}>
              Ouvrir le dossier
            </Button>
            <Button variant="outline" onClick={() => router.push('/')}>
              Tableau de bord
            </Button>
          </div>
        </SurfaceCard>
      ) : devices.length === 0 ? (
        <EmptyStateView
          title="Enregistrez d’abord un appareil"
          description="Une demande d’intervention doit être rattachée à un smartphone actif de votre inventaire."
          actionLabel="Aller à mes appareils"
          actionHref="/devices"
        />
      ) : (
        <SurfaceCard className="max-w-2xl">
          {submitError ? (
            <div className="mb-5">
              <InlineFeedback tone="error" title="Création refusée" message={submitError} />
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <FieldLabel htmlFor="new-device" required>
                Appareil concerné
              </FieldLabel>
              <SelectInput
                id="new-device"
                value={deviceId}
                error={Boolean(fieldErrors.deviceId)}
                onChange={(e) => setDeviceId(e.target.value)}
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.brand} {d.model} · {d.storage} (IMEI ···{d.serialOrImei.slice(-4)})
                  </option>
                ))}
              </SelectInput>
              {fieldErrors.deviceId ? (
                <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.deviceId}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="new-type" required>
                  Type de service
                </FieldLabel>
                <SelectInput
                  id="new-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value as ServiceType)}
                >
                  {SERVICE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {SERVICE_TYPE_LABELS[st]}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="new-loc" required>
                  Comptoir de dépôt
                </FieldLabel>
                <SelectInput
                  id="new-loc"
                  value={intakeLocation}
                  onChange={(e) => setIntakeLocation(e.target.value)}
                >
                  {INTAKE_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="new-title" required>
                Titre synthétique
              </FieldLabel>
              <TextInput
                id="new-title"
                value={title}
                error={Boolean(fieldErrors.title)}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex. Écran fissuré après chute"
              />
              {fieldErrors.title ? (
                <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.title}</p>
              ) : null}
            </div>

            <div>
              <FieldLabel htmlFor="new-desc" required>
                Description détaillée
              </FieldLabel>
              <TextArea
                id="new-desc"
                value={description}
                error={Boolean(fieldErrors.description)}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Décrivez les symptômes observés, circonstances de la panne et accessoires fournis."
              />
              {fieldErrors.description ? (
                <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.description}</p>
              ) : null}
            </div>

            {serviceType === 'AUTHORIZED_UNLOCK' ? (
              <InlineFeedback
                tone="info"
                title="Vérification légale requise au comptoir"
                message="Pour tout déblocage légalement autorisé, une preuve d’achat originale et une pièce d’identité seront contrôlées lors du dépôt."
              />
            ) : null}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2">
              <Link href="/interventions">
                <Button variant="outline" className="w-full sm:w-auto">
                  Annuler
                </Button>
              </Link>
              <Button type="submit" variant="primary" loading={submitting}>
                Enregistrer la demande
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}
    </AppShell>
  );
}
