'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Crosshair, MapPin, ShieldCheck } from 'lucide-react';
import { serviceRequestsApi } from '@/lib/api/client';
import type { AppointmentRecord, AppointmentWindow, ServiceLocationRecord, ServiceProgressRecord, ServiceRequestRecord } from '@/lib/types/openapi-v1';
import { Button, FieldLabel, SelectInput, StatusLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';

type GeoState = 'idle' | 'capturing' | 'ready' | 'permission_denied' | 'unavailable' | 'timeout' | 'unsupported';
const CONSENT_VERSION = 'location-v1';
const MAX_ACCEPTED_ACCURACY_METERS = 100;
type HomeFormValues = { label: string; addressLine: string; city: string; landmark: string; latitude: string; longitude: string; startsAt: string; endsAt: string };

function toLocalInputValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function defaultWindow() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { startsAt: toLocalInputValue(start), endsAt: toLocalInputValue(end) };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function appointmentLabel(state: AppointmentRecord['state']) {
  return ({ REQUESTED: 'Demandé', PROPOSED: 'Alternative proposée', CONFIRMED: 'Confirmé par MMC', RESCHEDULED: 'Replanifié par MMC', CANCELLED: 'Annulé', COMPLETED: 'Terminé', NO_SHOW: 'Non présenté' })[state];
}

function appointmentTone(state: AppointmentRecord['state']) {
  if (state === 'CONFIRMED' || state === 'COMPLETED') return 'success' as const;
  if (state === 'CANCELLED' || state === 'NO_SHOW') return 'danger' as const;
  return state === 'PROPOSED' || state === 'RESCHEDULED' ? 'warning' as const : 'brand' as const;
}

function assignmentLabel(state: NonNullable<ServiceProgressRecord['assignment']>['state']) {
  return ({ ASSIGNED: 'Technicien affecté', EN_ROUTE: 'Technicien en route', ARRIVED: 'Technicien arrivé', IN_PROGRESS: 'Intervention en cours', COMPLETED: 'Intervention terminée', CANCELLED: 'Mission annulée' })[state];
}

export function HomeServicePanel({ request }: { request: ServiceRequestRecord }) {
  const [location, setLocation] = useState<ServiceLocationRecord | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [progress, setProgress] = useState<ServiceProgressRecord | null>(null);
  const [windows, setWindows] = useState<AppointmentWindow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [geoState, setGeoState] = useState<GeoState>('idle');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [captured, setCaptured] = useState<{ latitude: number; longitude: number; accuracyMeters: number } | null>(null);
  const [form, setForm] = useState<HomeFormValues>({ label: 'Mon domicile', addressLine: '', city: '', landmark: '', latitude: '', longitude: '', ...defaultWindow() });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [savedLocation, allAppointments, currentProgress] = await Promise.all([
        serviceRequestsApi.getLocation(request.id).catch(() => null),
        serviceRequestsApi.listAppointments(),
        serviceRequestsApi.getProgress(request.id),
      ]);
      const availableWindows = savedLocation?.coverageStatus === 'COVERED' ? await serviceRequestsApi.listAppointmentWindows(request.id) : [];
      setLocation(savedLocation);
      setAppointments(allAppointments.filter((item) => item.serviceRequestId === request.id));
      setProgress(currentProgress);
      setWindows(availableWindows);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Impossible de charger le suivi domicile.');
    } finally {
      setLoading(false);
    }
  }, [request.id]);

  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  const latestAppointment = appointments.at(-1);
  const activeAppointment = useMemo(() => appointments.find((item) => !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(item.state)), [appointments]);
  const captureLocation = () => {
    setError('');
    setNotice('');
    if (!navigator.geolocation) { setGeoState('unsupported'); return; }
    setGeoState('capturing');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy };
        setCaptured(next);
        setForm((current) => ({ ...current, latitude: String(next.latitude), longitude: String(next.longitude) }));
        setGeoState('ready');
      },
      (cause) => setGeoState(cause.code === cause.PERMISSION_DENIED ? 'permission_denied' : cause.code === cause.TIMEOUT ? 'timeout' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  };

  const save = async (source: 'DEVICE_GPS' | 'MANUAL') => {
    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);
    const accuracyMeters = source === 'DEVICE_GPS' ? captured?.accuracyMeters ?? Number.NaN : 50;
    if (!form.label.trim() || !form.addressLine.trim() || !form.city.trim() || !Number.isFinite(latitude) || !Number.isFinite(longitude) || !Number.isFinite(accuracyMeters)) {
      setError('Complétez l’adresse, la ville et des coordonnées valides avant de confirmer.'); return;
    }
    if (source === 'DEVICE_GPS' && accuracyMeters > MAX_ACCEPTED_ACCURACY_METERS) {
      setError(`La précision actuelle est de ${Math.round(accuracyMeters)} m. Utilisez la position exacte ou la saisie manuelle.`); return;
    }
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await serviceRequestsApi.saveLocation(request.id, { label: form.label.trim(), addressLine: form.addressLine.trim(), city: form.city.trim(), landmark: form.landmark.trim() || undefined, latitude, longitude, accuracyMeters, source, capturedAt: new Date().toISOString(), consentVersion: CONSENT_VERSION, locationConfirmed: true });
      setLocation(saved); setNotice(saved.coverageStatus === 'COVERED' ? 'Adresse enregistrée : le secteur est couvert.' : saved.coverageStatus === 'NEEDS_CONFIRMATION' ? 'Adresse enregistrée : l’équipe doit confirmer la couverture.' : 'Adresse enregistrée : ce secteur est hors zone.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Impossible d’enregistrer cette adresse.'); } finally { setSaving(false); }
  };

  const requestAppointment = async () => {
    setSaving(true); setError(''); setNotice('');
    try { const created = await serviceRequestsApi.requestAppointment(request.id, { startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() }); setAppointments((current) => [...current, created]); setNotice('Votre créneau est demandé. L’équipe MMC doit encore le confirmer.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Impossible de demander ce créneau.'); } finally { setSaving(false); }
  };

  const changeLocation = async () => {
    setSaving(true); setError(''); setNotice('');
    try { await serviceRequestsApi.archiveLocation(request.id); setLocation(null); setCaptured(null); setNotice('Vous pouvez maintenant fournir une nouvelle position.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Cette adresse ne peut pas être modifiée maintenant.'); } finally { setSaving(false); }
  };

  if (request.channel !== 'HOME') return null;
  if (loading) return <SurfaceCard><p className="text-sm text-[#5C5170]">Chargement du service à domicile…</p></SurfaceCard>;
  return <div className="space-y-5">
    <SurfaceCard tinted>
      <div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-white text-[#6D00D9] flex items-center justify-center shrink-0"><MapPin className="w-5 h-5" /></div><div><h2 className="font-bold text-[#25005B]">Lieu de l’intervention</h2><p className="mt-1 text-sm text-[#5C5170]">Votre position sert uniquement à organiser cette demande. Elle n’est jamais suivie en arrière-plan.</p></div></div>
      {location ? <div className="mt-5 rounded-xl border border-[#D9F2E0] bg-[#F5FFF7] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[#14532D]">{location.label}</p><StatusLabel label={location.coverageStatus === 'COVERED' ? 'Zone couverte' : location.coverageStatus === 'NEEDS_CONFIRMATION' ? 'À confirmer par MMC' : 'Hors zone'} tone={location.coverageStatus === 'COVERED' ? 'success' : location.coverageStatus === 'NEEDS_CONFIRMATION' ? 'warning' : 'danger'} /></div><p className="mt-1 text-sm text-[#36513C]">{location.addressLine}, {location.city}{location.landmark ? ` · ${location.landmark}` : ''}</p><p className="mt-2 text-xs text-[#5C5170]">Position fournie par {location.source === 'DEVICE_GPS' ? 'GPS de cet appareil' : 'saisie manuelle'} · précision {Math.round(location.accuracyMeters)} m</p><Button className="mt-4" variant="ghost" size="sm" onClick={() => void changeLocation()} loading={saving}>Modifier le lieu</Button></div> : <LocationForm form={form} setForm={setForm} geoState={geoState} captured={captured} captureLocation={captureLocation} save={save} saving={saving} />}
    </SurfaceCard>
    <SurfaceCard>
      <div className="flex items-start gap-3"><div className="w-10 h-10 rounded-xl bg-[#F7ECFF] text-[#6D00D9] flex items-center justify-center shrink-0"><CalendarClock className="w-5 h-5" /></div><div><h2 className="font-bold text-[#25005B]">Demander un créneau</h2><p className="mt-1 text-sm text-[#5C5170]">Choisissez une plage de disponibilité. Elle devient effective après confirmation de l’équipe.</p></div></div>
      {latestAppointment ? <div className="mt-5 rounded-xl border border-[#E8DEF2] bg-[#FBF9FE] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold text-[#25005B]">{formatDate(latestAppointment.startsAt)} – {new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' }).format(new Date(latestAppointment.endsAt))}</p><p className="mt-1 text-xs text-[#5C5170]">La décision finale appartient à l’équipe MMC.</p></div><StatusLabel label={appointmentLabel(latestAppointment.state)} tone={appointmentTone(latestAppointment.state)} /></div><div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] text-[#7A6E8F]"><div className={latestAppointment.state !== 'CANCELLED' ? 'text-[#6D00D9] font-semibold' : ''}>Demande envoyée</div><div className={['CONFIRMED', 'RESCHEDULED', 'COMPLETED'].includes(latestAppointment.state) ? 'text-[#15803D] font-semibold' : ''}>Créneau décidé</div><div className={latestAppointment.state === 'COMPLETED' ? 'text-[#15803D] font-semibold' : ''}>Intervention terminée</div></div></div> : null}
      {!activeAppointment ? <div className="mt-5 grid gap-4 sm:grid-cols-2">{windows.length ? <div className="sm:col-span-2"><FieldLabel htmlFor="appointment-window" required>Fenêtres disponibles</FieldLabel><SelectInput id="appointment-window" value={`${form.startsAt}|${form.endsAt}`} onChange={(event) => { const [startsAt, endsAt] = event.target.value.split('|'); setForm((current) => ({ ...current, startsAt: startsAt ?? current.startsAt, endsAt: endsAt ?? current.endsAt })); }}><option value="">Choisir une fenêtre proposée par MMC</option>{windows.map((window) => <option key={`${window.startsAt}|${window.endsAt}`} value={`${toLocalInputValue(new Date(window.startsAt))}|${toLocalInputValue(new Date(window.endsAt))}`}>{formatDate(window.startsAt)} → {new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' }).format(new Date(window.endsAt))}</option>)}</SelectInput></div> : null}<div><FieldLabel htmlFor="appointment-start" required>Début souhaité</FieldLabel><TextInput id="appointment-start" type="datetime-local" value={form.startsAt} onChange={(event) => setForm((current) => ({ ...current, startsAt: event.target.value }))} /></div><div><FieldLabel htmlFor="appointment-end" required>Fin souhaitée</FieldLabel><TextInput id="appointment-end" type="datetime-local" value={form.endsAt} onChange={(event) => setForm((current) => ({ ...current, endsAt: event.target.value }))} /></div><Button className="sm:col-span-2" variant="primary" onClick={() => void requestAppointment()} loading={saving} disabled={!location || location.coverageStatus !== 'COVERED'} iconLeft={<CalendarClock className="w-4 h-4" />}>Demander ce créneau</Button></div> : null}
      {progress?.assignment ? <div className="mt-4 rounded-xl border border-[#D9F2E0] bg-[#F5FFF7] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-[#14532D]">Suivi de la mission</p><StatusLabel label={assignmentLabel(progress.assignment.state)} tone={progress.assignment.state === 'CANCELLED' ? 'danger' : progress.assignment.state === 'COMPLETED' ? 'success' : 'cyan'} /></div>{progress.assignment.completionReport ? <p className="mt-2 text-sm text-[#36513C]">Compte rendu : {progress.assignment.completionReport}</p> : <p className="mt-2 text-xs text-[#5C5170]">Les prochaines étapes apparaîtront ici après chaque événement terrain.</p>}</div> : null}
      {error ? <p role="alert" className="mt-4 text-sm text-[#BE123C]">{error}</p> : null}{notice ? <p role="status" className="mt-4 text-sm text-[#15803D]">{notice}</p> : null}
    </SurfaceCard>
  </div>;
}

function LocationForm({ form, setForm, geoState, captured, captureLocation, save, saving }: { form: HomeFormValues; setForm: React.Dispatch<React.SetStateAction<HomeFormValues>>; geoState: GeoState; captured: { accuracyMeters: number } | null; captureLocation: () => void; save: (source: 'DEVICE_GPS' | 'MANUAL') => Promise<void>; saving: boolean }) {
  const geoMessage = geoState === 'permission_denied' ? 'La permission de localisation a été refusée. Vous pouvez saisir un point manuel.' : geoState === 'timeout' ? 'La localisation a pris trop de temps. Réessayez dehors ou utilisez la saisie manuelle.' : geoState === 'unavailable' ? 'La position est indisponible. Vérifiez le GPS ou utilisez la saisie manuelle.' : geoState === 'unsupported' ? 'Ce navigateur ne propose pas la géolocalisation. Utilisez la saisie manuelle.' : '';
  return <div className="mt-5 space-y-4"><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={captureLocation} loading={geoState === 'capturing'} iconLeft={<Crosshair className="w-4 h-4" />}>Utiliser ma position exacte</Button>{captured ? <span className="inline-flex items-center gap-1.5 text-xs text-[#15803D]"><CheckCircle2 className="w-4 h-4" />Précision {Math.round(captured.accuracyMeters)} m</span> : null}</div>{geoMessage ? <p role="alert" className="text-sm text-[#B45309]">{geoMessage}</p> : null}<div className="grid gap-4 sm:grid-cols-2"><div><FieldLabel htmlFor="location-label" required>Nom du lieu</FieldLabel><TextInput id="location-label" value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} /></div><div><FieldLabel htmlFor="location-city" required>Ville</FieldLabel><TextInput id="location-city" value={form.city} onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))} /></div><div className="sm:col-span-2"><FieldLabel htmlFor="location-address" required>Adresse</FieldLabel><TextInput id="location-address" value={form.addressLine} onChange={(event) => setForm((current) => ({ ...current, addressLine: event.target.value }))} placeholder="Rue, numéro, quartier" /></div><div className="sm:col-span-2"><FieldLabel htmlFor="location-landmark">Repère / indication</FieldLabel><TextInput id="location-landmark" value={form.landmark} onChange={(event) => setForm((current) => ({ ...current, landmark: event.target.value }))} /></div><div><FieldLabel htmlFor="location-latitude" required>Latitude</FieldLabel><TextInput id="location-latitude" inputMode="decimal" value={form.latitude} onChange={(event) => setForm((current) => ({ ...current, latitude: event.target.value }))} placeholder="-4.3…" /></div><div><FieldLabel htmlFor="location-longitude" required>Longitude</FieldLabel><TextInput id="location-longitude" inputMode="decimal" value={form.longitude} onChange={(event) => setForm((current) => ({ ...current, longitude: event.target.value }))} placeholder="15.3…" /></div></div><p className="text-xs text-[#7A6E8F]">La position n’est envoyée qu’après votre action explicite. Coordonnées manuelles acceptées si le GPS est refusé, indisponible ou imprécis.</p><div className="flex flex-wrap gap-2"><Button variant="primary" onClick={() => void save('DEVICE_GPS')} loading={saving} disabled={!captured}>Confirmer la position GPS</Button><Button variant="secondary" onClick={() => void save('MANUAL')} loading={saving}>Enregistrer cette adresse manuelle</Button></div><p className="text-xs text-[#7A6E8F] inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" />Votre consentement est demandé au moment de la confirmation.</p></div>;
}
