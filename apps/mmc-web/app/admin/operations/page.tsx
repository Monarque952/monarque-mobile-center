'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, MapPin, RefreshCw, UserRound, Wrench, XCircle } from 'lucide-react';
import { operationsApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { FieldAssignmentDetail, OperationsOverview, ServiceZoneRecord, TechnicianAvailabilityRecord } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, SelectInput, StatusLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

const stateLabels: Record<string, string> = {
  SUBMITTED: 'Nouvelle', QUALIFYING: 'En qualification', NEEDS_INFORMATION: 'Informations requises',
  OUT_OF_ZONE: 'Hors zone', NO_SLOT: 'Sans créneau', BLOCKED: 'Bloquée', ACCEPTED: 'Acceptée',
  SCHEDULED: 'Planifiée', ASSIGNED: 'Affectée', EN_ROUTE: 'En route', ARRIVED: 'Arrivée', IN_PROGRESS: 'En cours', COMPLETED: 'Terminée', CANCELLED: 'Annulée', NO_SHOW: 'Absent',
};

function label(value: string) { return stateLabels[value] ?? value.replaceAll('_', ' '); }
function date(value: string) { return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); }
function localDateTime(value: string) { const dateValue = new Date(value); const offset = dateValue.getTimezoneOffset() * 60_000; return new Date(dateValue.getTime() - offset).toISOString().slice(0, 16); }

type CalendarAppointment = OperationsOverview['calendar'][number];
type RunAction = (key: string, action: () => Promise<unknown>, success: string) => Promise<void>;

function AppointmentCalendar({ calendar, busy, run }: { calendar: CalendarAppointment[]; busy: string | null; run: RunAction }) {
  const [action, setAction] = useState<Record<string, 'RESCHEDULE' | 'CANCEL' | undefined>>({});
  const [drafts, setDrafts] = useState<Record<string, { startsAt: string; endsAt: string; reason: string }>>({});
  const [stateFilter, setStateFilter] = useState('ALL');

  const openAction = (appointment: CalendarAppointment, nextAction: 'RESCHEDULE' | 'CANCEL') => {
    setAction((current) => ({ ...current, [appointment.id]: nextAction }));
    setDrafts((current) => ({ ...current, [appointment.id]: current[appointment.id] ?? { startsAt: localDateTime(appointment.startsAt), endsAt: localDateTime(appointment.endsAt), reason: '' } }));
  };

  const visibleCalendar = stateFilter === 'ALL' ? calendar : calendar.filter((appointment) => appointment.state === stateFilter);

  return <SurfaceCard className="p-0 overflow-hidden">
    <div className="p-5 border-b border-[#E8DEF2] flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-[#25005B]">Calendrier des interventions</h2><p className="text-xs text-[#7A6E8F]">Filtrez les rendez-vous et traitez les conflits depuis le serveur.</p></div><SelectInput aria-label="Filtrer les rendez-vous par état" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)}><option value="ALL">Tous les états</option><option value="REQUESTED">Demandés</option><option value="CONFIRMED">Confirmés</option><option value="RESCHEDULED">Replanifiés</option><option value="CANCELLED">Annulés</option></SelectInput></div>
    <div className="overflow-x-auto"><table className="w-full min-w-[920px] text-sm"><thead className="bg-[#FBF8FE] text-xs text-[#7A6E8F]"><tr><th className="p-4 text-left">Horaire</th><th className="p-4 text-left">Client / demande</th><th className="p-4 text-left">État</th><th className="p-4 text-left">Actions</th></tr></thead><tbody>{visibleCalendar.slice(0, 20).map((appointment) => {
      const active = !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(appointment.state);
      const canConfirm = ['REQUESTED', 'PROPOSED', 'RESCHEDULED'].includes(appointment.state);
      const currentAction = action[appointment.id];
      const draft = drafts[appointment.id];
      return <React.Fragment key={appointment.id}>
        <tr className="border-t border-[#F2EAF8]"><td className="p-4 tabular-nums">{date(appointment.startsAt)}<br /><span className="text-xs text-[#7A6E8F]">→ {date(appointment.endsAt)}</span></td><td className="p-4"><p className="font-semibold">{appointment.customer.name}</p><p className="text-xs text-[#5C5170]">{appointment.title}</p></td><td className="p-4"><StatusLabel label={label(appointment.state)} tone={appointment.state === 'CANCELLED' ? 'danger' : appointment.state === 'CONFIRMED' ? 'success' : 'brand'} /></td><td className="p-4"><div className="flex flex-wrap gap-2">{canConfirm ? <Button size="sm" variant="outline" loading={busy === `confirm-${appointment.id}`} onClick={() => void run(`confirm-${appointment.id}`, () => operationsApi.confirmAppointment(appointment.id), 'Le rendez-vous a été confirmé.')}>Confirmer</Button> : null}{active ? <Button size="sm" variant="ghost" onClick={() => openAction(appointment, 'RESCHEDULE')}>Replanifier</Button> : null}{active ? <Button size="sm" variant="danger" onClick={() => openAction(appointment, 'CANCEL')}>Annuler</Button> : null}</div></td></tr>
        {currentAction && draft ? <tr className="border-t border-[#F2EAF8] bg-[#FBF8FE]"><td colSpan={4} className="p-4"><div className="grid gap-3 md:grid-cols-[1fr_1fr_1.4fr_auto] items-end"><div>{currentAction === 'RESCHEDULE' ? <><label htmlFor={`start-${appointment.id}`} className="block text-xs font-medium text-[#0D0920] mb-1">Nouveau début</label><TextInput id={`start-${appointment.id}`} type="datetime-local" value={draft.startsAt} onChange={(event) => setDrafts((current) => ({ ...current, [appointment.id]: { ...draft, startsAt: event.target.value } }))} /></> : <p className="text-sm text-[#BE123C]">Cette annulation sera tracée et notifiée au client.</p>}</div>{currentAction === 'RESCHEDULE' ? <div><label htmlFor={`end-${appointment.id}`} className="block text-xs font-medium text-[#0D0920] mb-1">Nouvelle fin</label><TextInput id={`end-${appointment.id}`} type="datetime-local" value={draft.endsAt} onChange={(event) => setDrafts((current) => ({ ...current, [appointment.id]: { ...draft, endsAt: event.target.value } }))} /></div> : <div /> }<div><label htmlFor={`reason-${appointment.id}`} className="block text-xs font-medium text-[#0D0920] mb-1">Motif obligatoire</label><TextInput id={`reason-${appointment.id}`} value={draft.reason} placeholder="Motif de la décision" onChange={(event) => setDrafts((current) => ({ ...current, [appointment.id]: { ...draft, reason: event.target.value } }))} /></div><div className="flex gap-2"><Button size="sm" variant={currentAction === 'CANCEL' ? 'danger' : 'primary'} disabled={!draft.reason.trim()} loading={busy === `${currentAction.toLowerCase()}-${appointment.id}`} onClick={() => { if (currentAction === 'CANCEL') void run(`cancel-${appointment.id}`, () => operationsApi.cancelAppointment(appointment.id, draft.reason.trim()), 'Le rendez-vous a été annulé.'); else void run(`reschedule-${appointment.id}`, () => operationsApi.rescheduleAppointment(appointment.id, { startsAt: new Date(draft.startsAt).toISOString(), endsAt: new Date(draft.endsAt).toISOString(), reason: draft.reason.trim() }), 'Le rendez-vous a été replanifié.'); setAction((current) => ({ ...current, [appointment.id]: undefined })); }}>{currentAction === 'CANCEL' ? 'Confirmer l’annulation' : 'Enregistrer'}</Button><Button size="sm" variant="ghost" onClick={() => setAction((current) => ({ ...current, [appointment.id]: undefined }))}>Fermer</Button></div></div></td></tr> : null}
      </React.Fragment>;
    })}</tbody></table>{visibleCalendar.length === 0 ? <p className="p-5 text-sm text-[#5C5170]">Aucun rendez-vous pour ce filtre.</p> : null}</div>
  </SurfaceCard>;
}

function FieldOperationsControls({ data, busy, run }: { data: OperationsOverview; busy: string | null; run: RunAction }) {
  const [zones, setZones] = useState<ServiceZoneRecord[]>([]);
  const [availability, setAvailability] = useState<TechnicianAvailabilityRecord[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
  const [assignmentDetail, setAssignmentDetail] = useState<FieldAssignmentDetail | null>(null);
  const [report, setReport] = useState('');
  const [zoneForm, setZoneForm] = useState({ code: '', city: '', name: '', centerLatitude: '', centerLongitude: '', radiusMeters: '1000' });
  const [availabilityForm, setAvailabilityForm] = useState({ technicianAccountId: '', startsAt: '', endsAt: '' });

  const refresh = useCallback(async () => {
    const [nextZones, nextAvailability] = await Promise.all([operationsApi.listZones(), operationsApi.listAvailability()]);
    setZones(nextZones); setAvailability(nextAvailability);
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => void refresh(), 0); return () => window.clearTimeout(timer); }, [refresh]);

  const selectedAssignment = data.activeAssignments.find((assignment) => assignment.id === selectedAssignmentId) ?? null;
  const selectedNextEvent = selectedAssignment?.state === 'ASSIGNED' ? 'EN_ROUTE' : selectedAssignment?.state === 'EN_ROUTE' ? 'ARRIVED' : selectedAssignment?.state === 'ARRIVED' ? 'STARTED' : selectedAssignment?.state === 'IN_PROGRESS' ? 'COMPLETED' : null;

  return <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
    <SurfaceCard>
      <div className="mb-4"><h2 className="font-bold text-[#25005B]">Zones et quartiers couverts</h2><p className="text-xs text-[#7A6E8F]">Toute modification est contrôlée par l’API et influence la couverture domicile.</p></div>
      <div className="grid grid-cols-2 gap-2">
        <TextInput aria-label="Code de zone" placeholder="Code" value={zoneForm.code} onChange={(event) => setZoneForm((current) => ({ ...current, code: event.target.value }))} />
        <TextInput aria-label="Ville de zone" placeholder="Ville" value={zoneForm.city} onChange={(event) => setZoneForm((current) => ({ ...current, city: event.target.value }))} />
        <TextInput className="col-span-2" aria-label="Nom de zone" placeholder="Nom du quartier / zone" value={zoneForm.name} onChange={(event) => setZoneForm((current) => ({ ...current, name: event.target.value }))} />
        <TextInput aria-label="Latitude du centre" type="number" step="any" placeholder="Latitude" value={zoneForm.centerLatitude} onChange={(event) => setZoneForm((current) => ({ ...current, centerLatitude: event.target.value }))} />
        <TextInput aria-label="Longitude du centre" type="number" step="any" placeholder="Longitude" value={zoneForm.centerLongitude} onChange={(event) => setZoneForm((current) => ({ ...current, centerLongitude: event.target.value }))} />
        <TextInput aria-label="Rayon en mètres" type="number" min="100" step="100" placeholder="Rayon (m)" value={zoneForm.radiusMeters} onChange={(event) => setZoneForm((current) => ({ ...current, radiusMeters: event.target.value }))} />
        <Button size="sm" disabled={!zoneForm.code.trim() || !zoneForm.city.trim() || !zoneForm.name.trim() || !zoneForm.centerLatitude || !zoneForm.centerLongitude || !zoneForm.radiusMeters} loading={busy === 'zone-create'} onClick={() => void run('zone-create', async () => { await operationsApi.createZone({ code: zoneForm.code.trim(), city: zoneForm.city.trim(), name: zoneForm.name.trim(), centerLatitude: Number(zoneForm.centerLatitude), centerLongitude: Number(zoneForm.centerLongitude), radiusMeters: Number(zoneForm.radiusMeters) }); await refresh(); setZoneForm({ code: '', city: '', name: '', centerLatitude: '', centerLongitude: '', radiusMeters: '1000' }); }, 'La zone de couverture a été créée.')}>Ajouter la zone</Button>
      </div>
      <div className="mt-4 space-y-2">{zones.length === 0 ? <p className="text-sm text-[#5C5170]">Aucune zone chargée.</p> : zones.slice(0, 8).map((zone) => <div key={zone.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E8DEF2] p-3"><div><p className="text-sm font-semibold">{zone.name} · {zone.city}</p><p className="text-xs text-[#7A6E8F]">{zone.code} · rayon {zone.radiusMeters} m</p></div><Button size="sm" variant={zone.active ? 'danger' : 'outline'} loading={busy === `zone-${zone.id}`} onClick={() => void run(`zone-${zone.id}`, async () => { await operationsApi.updateZone(zone.id, { active: !zone.active }); await refresh(); }, zone.active ? 'La zone a été désactivée.' : 'La zone a été réactivée.')}>{zone.active ? 'Désactiver' : 'Réactiver'}</Button></div>)}</div>
    </SurfaceCard>

    <SurfaceCard>
      <div className="mb-4"><h2 className="font-bold text-[#25005B]">Disponibilités techniciens</h2><p className="text-xs text-[#7A6E8F]">Les créneaux publiés alimentent les fenêtres proposées aux clients.</p></div>
      <div className="grid gap-2">
        <SelectInput aria-label="Technicien disponible" value={availabilityForm.technicianAccountId} onChange={(event) => setAvailabilityForm((current) => ({ ...current, technicianAccountId: event.target.value }))}><option value="">Choisir un technicien</option>{data.technicians.map((technician) => <option key={technician.id} value={technician.id}>{technician.fullName}</option>)}</SelectInput>
        <div className="grid grid-cols-2 gap-2"><TextInput aria-label="Début disponibilité" type="datetime-local" value={availabilityForm.startsAt} onChange={(event) => setAvailabilityForm((current) => ({ ...current, startsAt: event.target.value }))} /><TextInput aria-label="Fin disponibilité" type="datetime-local" value={availabilityForm.endsAt} onChange={(event) => setAvailabilityForm((current) => ({ ...current, endsAt: event.target.value }))} /></div>
        <Button size="sm" disabled={!availabilityForm.technicianAccountId || !availabilityForm.startsAt || !availabilityForm.endsAt} loading={busy === 'availability-create'} onClick={() => void run('availability-create', async () => { await operationsApi.createAvailability({ technicianAccountId: availabilityForm.technicianAccountId, startsAt: new Date(availabilityForm.startsAt).toISOString(), endsAt: new Date(availabilityForm.endsAt).toISOString() }); await refresh(); setAvailabilityForm({ technicianAccountId: '', startsAt: '', endsAt: '' }); }, 'La disponibilité a été publiée.')}>Publier la disponibilité</Button>
      </div>
      <div className="mt-4 space-y-2">{availability.length === 0 ? <p className="text-sm text-[#5C5170]">Aucune disponibilité chargée.</p> : availability.slice(0, 8).map((slot) => <div key={slot.id} className="rounded-xl border border-[#E8DEF2] p-3"><p className="text-sm font-semibold">{data.technicians.find((technician) => technician.id === slot.technicianAccountId)?.fullName ?? 'Technicien'}</p><p className="text-xs text-[#7A6E8F]">{date(slot.startsAt)} → {date(slot.endsAt)} · {slot.state}</p></div>)}</div>
    </SurfaceCard>

    <SurfaceCard className="xl:col-span-2">
      <div className="mb-4"><h2 className="font-bold text-[#25005B]">Exécution et preuve de mission</h2><p className="text-xs text-[#7A6E8F]">La position exacte n’est chargée qu’à la demande et reste soumise à l’autorisation serveur.</p></div>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto] items-start"><SelectInput aria-label="Mission à exécuter" value={selectedAssignmentId} onChange={(event) => { setSelectedAssignmentId(event.target.value); setAssignmentDetail(null); setReport(''); }}><option value="">Choisir une mission active</option>{data.activeAssignments.map((assignment) => <option key={assignment.id} value={assignment.id}>{assignment.customer.name} · {assignment.title} · {label(assignment.state)}</option>)}</SelectInput>{selectedAssignment ? <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" loading={busy === `detail-${selectedAssignment.id}`} onClick={() => void run(`detail-${selectedAssignment.id}`, async () => { setAssignmentDetail(await operationsApi.getAssignment(selectedAssignment.id)); }, 'Le détail autorisé de la mission a été chargé.')}>Voir la position autorisée</Button>{selectedNextEvent ? <Button size="sm" loading={busy === `event-${selectedAssignment.id}-${selectedNextEvent}`} disabled={selectedNextEvent === 'COMPLETED' && !report.trim()} onClick={() => void run(`event-${selectedAssignment.id}-${selectedNextEvent}`, () => operationsApi.recordVisitEvent(selectedAssignment.id, selectedNextEvent, report.trim() || undefined), selectedNextEvent === 'COMPLETED' ? 'La mission a été clôturée.' : `L’événement ${label(selectedNextEvent)} a été enregistré.`)}>{selectedNextEvent === 'COMPLETED' ? 'Clôturer la mission' : label(selectedNextEvent)}</Button> : null}{['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS'].includes(selectedAssignment.state) ? <Button size="sm" variant="danger" loading={busy === `event-${selectedAssignment.id}-CANCELLED`} onClick={() => void run(`event-${selectedAssignment.id}-CANCELLED`, () => operationsApi.recordVisitEvent(selectedAssignment.id, 'CANCELLED', report.trim() || 'Mission annulée par la coordination'), 'La mission a été annulée.')}>Annuler la mission</Button> : null}</div> : null}</div>
      {selectedAssignment && selectedNextEvent === 'COMPLETED' ? <TextInput className="mt-3" aria-label="Compte rendu obligatoire" placeholder="Compte rendu obligatoire avant clôture" value={report} onChange={(event) => setReport(event.target.value)} /> : null}
      {assignmentDetail?.location ? <div className="mt-4 rounded-xl bg-[#FFF7ED] p-4 text-sm"><p className="font-semibold text-[#9A3412]">Position exacte autorisée par le serveur</p><p>{assignmentDetail.location.label} · {assignmentDetail.location.addressLine} · {assignmentDetail.location.city}</p><p className="text-xs">{assignmentDetail.location.latitude}, {assignmentDetail.location.longitude} · précision {assignmentDetail.location.accuracyMeters} m</p></div> : null}
    </SurfaceCard>
  </div>;
}

export default function OperationsConsolePage() {
  const { scenarioTick, announce } = useApp();
  const [data, setData] = useState<OperationsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<string | null>(null);
  const [qualification, setQualification] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [technicianChoice, setTechnicianChoice] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await operationsApi.getOverview()); } catch (err) { setError(err); } finally { setLoading(false); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load, scenarioTick]);

  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try { await action(); announce({ tone: 'success', title: 'Action enregistrée', description: success }); await load(); }
    catch (err) { announce({ tone: 'error', title: 'Action refusée', description: err instanceof Error ? err.message : 'Le serveur a refusé cette action.' }); }
    finally { setBusy(null); }
  };

  const selected = useMemo(() => data?.activeAssignments.find((item) => item.id === selectedAssignment) ?? null, [data, selectedAssignment]);

  return <AppShell mode="admin" title="Pilotage terrain" subtitle="Qualifiez les demandes, sécurisez le planning et suivez les interventions sans exposer les coordonnées privées.">
    {loading ? <LoadingGrid rows={4} /> : error ? <ApiErrorView error={error} onRetry={load} backHref="/admin" /> : !data ? <EmptyStateView title="Console indisponible" description="Aucune donnée opérationnelle n’a été reçue." /> : <div className="space-y-6">
      <div className="flex justify-end"><Button variant="outline" size="sm" iconLeft={<RefreshCw className="w-4 h-4" />} onClick={() => void load()}>Actualiser</Button></div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[['Demandes ouvertes', data.metrics.openRequests], ['Bloquées', data.metrics.blockedRequests], ['Non affectées', data.metrics.unassignedRequests], ['Rendez-vous', data.metrics.scheduledAppointments], ['Visites actives', data.metrics.activeVisits]].map(([title, value]) => <SurfaceCard key={String(title)} className="p-4"><p className="text-xs text-[#5C5170]">{title}</p><p className="mt-1 text-2xl font-bold text-[#25005B] tabular-nums">{value}</p></SurfaceCard>)}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SurfaceCard className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E8DEF2] flex items-center gap-2"><ClipboardList className="w-5 h-5 text-[#6D00D9]" /><div><h2 className="font-bold text-[#25005B]">File de qualification</h2><p className="text-xs text-[#7A6E8F]">Demandes récentes et prochaine décision serveur.</p></div></div>
          {data.queue.length === 0 ? <p className="p-5 text-sm text-[#5C5170]">Aucune demande ouverte.</p> : <div className="divide-y divide-[#F2EAF8]">{data.queue.slice(0, 12).map((request) => <div key={request.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-semibold text-[#0D0920] truncate">{request.title}</p><p className="text-xs text-[#5C5170]">{request.customer.name} · {request.service.name} · {request.channel}</p></div><StatusLabel label={label(request.state)} tone={request.attention.length ? 'warning' : 'brand'} /></div>
            <div className="grid grid-cols-[1fr_auto] gap-2"><SelectInput aria-label={`Décision pour ${request.title}`} value={qualification[request.id] ?? request.state} onChange={(event) => setQualification((prev) => ({ ...prev, [request.id]: event.target.value }))}><option value="QUALIFYING">En qualification</option><option value="NEEDS_INFORMATION">Demander des informations</option><option value="OUT_OF_ZONE">Hors zone</option><option value="NO_SLOT">Sans créneau</option><option value="BLOCKED">Bloquer</option></SelectInput><Button size="sm" disabled={['NEEDS_INFORMATION', 'OUT_OF_ZONE', 'NO_SLOT', 'BLOCKED'].includes(qualification[request.id] ?? request.state) && !(reasons[request.id] ?? '').trim()} loading={busy === `qualify-${request.id}`} onClick={() => void run(`qualify-${request.id}`, () => operationsApi.qualifyRequest(request.id, qualification[request.id] ?? 'QUALIFYING', reasons[request.id]), 'La qualification a été enregistrée.')}>Enregistrer</Button></div>
            <TextInput aria-label={`Motif pour ${request.title}`} placeholder="Motif obligatoire pour un blocage ou une information demandée" value={reasons[request.id] ?? ''} onChange={(event) => setReasons((prev) => ({ ...prev, [request.id]: event.target.value }))} />
            {!request.serviceCaseId && request.deviceId ? <Button size="sm" variant="outline" loading={busy === `convert-${request.id}`} onClick={() => void run(`convert-${request.id}`, () => operationsApi.convertRequestToCase(request.id, request.deviceId!), 'La demande a été convertie en dossier atelier.')}>Convertir en dossier atelier</Button> : null}
            {request.appointmentId && !request.fieldAssignmentId ? <div className="grid grid-cols-[1fr_auto] gap-2"><SelectInput aria-label={`Technicien pour ${request.title}`} value={technicianChoice[request.id] ?? ''} onChange={(event) => setTechnicianChoice((prev) => ({ ...prev, [request.id]: event.target.value }))}><option value="">Choisir un technicien</option>{data.technicians.map((technician) => <option key={technician.id} value={technician.id}>{technician.fullName} · {technician.activeAssignments} active(s)</option>)}</SelectInput><Button size="sm" disabled={!technicianChoice[request.id]} loading={busy === `assign-${request.id}`} onClick={() => void run(`assign-${request.id}`, () => operationsApi.assignTechnician(request.id, request.appointmentId!, technicianChoice[request.id]), 'La mission a été affectée au technicien.')}>Affecter</Button></div> : null}
          </div>)}</div>}
        </SurfaceCard>

        <SurfaceCard className="p-0 overflow-hidden">
          <div className="p-5 border-b border-[#E8DEF2] flex items-center gap-2"><XCircle className="w-5 h-5 text-[#BE123C]" /><div><h2 className="font-bold text-[#25005B]">Dossiers bloqués et incidents</h2><p className="text-xs text-[#7A6E8F]">Chaque blocage doit conduire à une action tracée.</p></div></div>
          {data.blockedRequests.length === 0 ? <p className="p-5 text-sm text-[#15803D]">Aucun dossier bloqué.</p> : <div className="divide-y divide-[#F2EAF8]">{data.blockedRequests.slice(0, 12).map((request) => <div key={request.id} className="p-4"><div className="flex justify-between gap-3"><div><p className="text-sm font-semibold text-[#0D0920]">{request.title}</p><p className="text-xs text-[#5C5170]">{request.customer.name} · {request.service.name}</p></div><StatusLabel label={label(request.state)} tone="danger" /></div><p className="mt-2 text-xs text-[#BE123C]">{request.attention.join(' · ') || 'Revue requise'}</p></div>)}</div>}
        </SurfaceCard>
      </div>

      <AppointmentCalendar calendar={data.calendar} busy={busy} run={run} />

      <FieldOperationsControls data={data} busy={busy} run={run} />

      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6"><SurfaceCard className="p-0 overflow-hidden"><div className="p-5 border-b border-[#E8DEF2] flex items-center gap-2"><Wrench className="w-5 h-5 text-[#6D00D9]" /><div><h2 className="font-bold text-[#25005B]">Planning techniciens</h2><p className="text-xs text-[#7A6E8F]">Affectations actives et résumé de localisation.</p></div></div>{data.activeAssignments.length === 0 ? <p className="p-5 text-sm text-[#5C5170]">Aucune mission active.</p> : <div className="divide-y divide-[#F2EAF8]">{data.activeAssignments.map((assignment) => <button type="button" key={assignment.id} onClick={() => setSelectedAssignment(assignment.id)} className="w-full text-left p-4 hover:bg-[#FBF8FE] cursor-pointer"><div className="flex items-center justify-between gap-3"><div><p className="font-semibold text-[#0D0920]">{assignment.customer.name}</p><p className="text-xs text-[#5C5170]">{assignment.title} · {assignment.technician.name}</p></div><StatusLabel label={label(assignment.state)} tone="success" /></div><p className="mt-2 flex items-center gap-1 text-xs text-[#7A6E8F]"><MapPin className="w-3.5 h-3.5" />{assignment.location ? `${assignment.location.label} · ${assignment.location.city}` : 'Lieu non renseigné'}</p></button>)}</div>}</SurfaceCard>
        <SurfaceCard><div className="flex items-center gap-2 mb-4"><UserRound className="w-5 h-5 text-[#6D00D9]" /><h2 className="font-bold text-[#25005B]">Détail de mission</h2></div>{selected ? <div className="space-y-4"><div><p className="font-semibold text-[#0D0920]">{selected.title}</p><p className="text-sm text-[#5C5170]">{selected.customer.name} · {selected.technician.name}</p></div><div className="rounded-xl bg-[#FBF8FE] p-3 text-sm"><p className="font-medium text-[#25005B]">{selected.location?.label ?? 'Lieu non renseigné'}</p><p className="text-xs text-[#5C5170]">{selected.location?.city ?? '—'} · position exacte protégée</p></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" loading={busy === `event-${selected.id}`} onClick={() => void run(`event-${selected.id}`, () => operationsApi.recordVisitEvent(selected.id, 'EN_ROUTE'), 'Le départ a été enregistré.')}>Départ</Button><Button size="sm" variant="outline" loading={busy === `arrived-${selected.id}`} onClick={() => void run(`arrived-${selected.id}`, () => operationsApi.recordVisitEvent(selected.id, 'ARRIVED'), 'L’arrivée a été enregistrée.')}>Arrivée</Button><Button size="sm" loading={busy === `started-${selected.id}`} onClick={() => void run(`started-${selected.id}`, () => operationsApi.recordVisitEvent(selected.id, 'STARTED'), 'La visite est démarrée.')}>Démarrer</Button></div></div> : <p className="text-sm text-[#5C5170]">Sélectionnez une mission pour afficher son détail opérationnel.</p>}</SurfaceCard></div>

      <SurfaceCard><div className="flex items-center gap-2 mb-4"><CheckCircle2 className="w-5 h-5 text-[#15803D]" /><h2 className="font-bold text-[#25005B]">Charge des techniciens</h2></div><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{data.technicians.map((technician) => <div key={technician.id} className="rounded-xl border border-[#E8DEF2] p-3"><p className="font-semibold text-sm">{technician.fullName}</p><p className="text-xs text-[#5C5170]">{technician.activeAssignments} mission(s) active(s)</p></div>)}</div></SurfaceCard>

    </div>}
  </AppShell>;
}
