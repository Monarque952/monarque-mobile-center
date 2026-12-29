'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Home, MapPin, Store, Wrench } from 'lucide-react';
import { devicesApi, serviceRequestsApi, servicesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DeviceRecord, ServiceCatalogItem, ServiceRequestChannel } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, SelectInput, SurfaceCard, TextArea, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, InlineFeedback, LoadingGrid } from '@/components/ui/state-views';

const channels: Array<{ id: ServiceRequestChannel; label: string; description: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'HOME', label: 'À domicile', description: 'Un technicien vient chez vous, selon la zone couverte.', icon: Home },
  { id: 'BOUTIQUE', label: 'En boutique', description: 'Déposez votre appareil dans un point MonarQue.', icon: Store },
];

export default function ServicesPage() {
  const { scenarioTick, announce } = useApp();
  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [serviceId, setServiceId] = useState('');
  const [channel, setChannel] = useState<ServiceRequestChannel>('HOME');
  const [deviceId, setDeviceId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [catalog, ownedDevices] = await Promise.all([servicesApi.list(), devicesApi.list()]);
      setServices(catalog.filter((item) => item.active));
      setDevices(ownedDevices.filter((item) => !item.archived));
      if (!serviceId && catalog[0]) setServiceId(catalog[0].id);
      if (!deviceId && ownedDevices[0]) setDeviceId(ownedDevices[0].id);
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [deviceId, serviceId]);

  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load, scenarioTick]);

  const selectedService = services.find((item) => item.id === serviceId);
  const next = () => {
    const errors: Record<string, string> = {};
    if (!serviceId) errors.service = 'Choisissez le service dont vous avez besoin.';
    if (step === 2 && selectedService?.requiresDevice && !deviceId) errors.device = 'Sélectionnez un appareil concerné.';
    if (step === 2 && title.trim().length < 4) errors.title = 'Ajoutez un titre court pour votre demande.';
    if (step === 2 && description.trim().length < 15) errors.description = 'Décrivez le problème en quelques mots (15 caractères minimum).';
    setFieldErrors(errors);
    if (Object.keys(errors).length === 0) setStep((value) => (value === 1 ? 2 : 3));
  };

  const submit = async () => {
    setSubmitting(true); setFieldErrors({});
    try {
      const query = new URLSearchParams(window.location.search);
      const campaignCode = query.get('utm_campaign') ?? query.get('campaign');
      const referralCode = query.get('ref') ?? query.get('referral');
      const request = await serviceRequestsApi.create({ serviceId, deviceId: selectedService?.requiresDevice ? deviceId : deviceId || undefined, channel, title: title.trim(), problemDescription: description.trim(), source: campaignCode ? 'CAMPAIGN' : referralCode ? 'REFERRAL' : 'DIRECT', campaignCode: campaignCode || undefined, referralCode: referralCode || undefined });
      setCreatedId(request.id); announce({ tone: 'success', title: 'Demande envoyée', description: 'Votre demande est maintenant suivie par l’équipe MMC.' });
    } catch (err) { setFieldErrors({ form: err instanceof Error ? err.message : 'Impossible d’envoyer la demande.' }); }
    finally { setSubmitting(false); }
  };

  return <AppShell mode="client" title="Demander un service" subtitle="Dites-nous simplement ce dont vous avez besoin. L’équipe MonarQue vous recontactera avec la prochaine étape.">
    {loading ? <LoadingGrid rows={3} /> : error ? <ApiErrorView error={error} onRetry={load} /> : createdId ? <SurfaceCard className="max-w-xl mx-auto text-center py-10 space-y-4"><div className="mx-auto w-12 h-12 rounded-2xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center"><CheckCircle2 className="w-6 h-6" /></div><h2 className="text-xl font-bold text-[#25005B]">Demande envoyée</h2><p className="text-sm text-[#5C5170] leading-relaxed">Votre demande est reçue. Vous pourrez suivre son état et les prochaines actions depuis « Mes demandes ».</p><div className="flex justify-center gap-3"><Link href="/interventions"><Button variant="primary" iconRight={<ArrowRight className="w-4 h-4" />}>Voir mes demandes</Button></Link><Link href="/"><Button variant="outline">Accueil</Button></Link></div></SurfaceCard> : <div className="max-w-3xl mx-auto space-y-5">
      <div className="grid grid-cols-3 gap-2" aria-label="Étapes de la demande">{['Besoin', 'Détails', 'Confirmation'].map((name, index) => <div key={name} className={`rounded-xl px-3 py-2 text-xs font-semibold text-center ${step >= index + 1 ? 'bg-[#F7ECFF] text-[#25005B]' : 'bg-[#FBF8FE] text-[#7A6E8F]'}`}>{index + 1}. {name}</div>)}</div>
      {step === 1 ? <SurfaceCard><div className="flex items-center gap-2 mb-5"><Wrench className="w-5 h-5 text-[#6D00D9]" /><div><h2 className="text-lg font-bold text-[#25005B]">Quel service vous faut-il ?</h2><p className="text-sm text-[#5C5170]">Choisissez une prestation. Vous pourrez préciser le problème ensuite.</p></div></div><div className="grid sm:grid-cols-2 gap-3">{services.map((service) => <button type="button" key={service.id} onClick={() => { setServiceId(service.id); setFieldErrors({}); }} className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${serviceId === service.id ? 'border-[#6D00D9] bg-[#F7ECFF]' : 'border-[#E8DEF2] hover:border-[#B99AD9]'}`}><p className="font-semibold text-[#25005B]">{service.name}</p><p className="mt-1 text-xs text-[#5C5170] leading-relaxed">{service.description}</p>{service.requiresDevice ? <p className="mt-2 text-[11px] text-[#6D00D9]">Appareil concerné requis</p> : null}</button>)}</div>{fieldErrors.service ? <p className="mt-3 text-xs text-[#BE123C]">{fieldErrors.service}</p> : null}<div className="mt-6 flex justify-end"><Button variant="primary" onClick={next} iconRight={<ArrowRight className="w-4 h-4" />}>Continuer</Button></div></SurfaceCard> : step === 2 ? <SurfaceCard><h2 className="text-lg font-bold text-[#25005B]">Quelques précisions</h2><p className="mt-1 text-sm text-[#5C5170]">Ces informations aident l’équipe à comprendre votre besoin, sans formulaire compliqué.</p><div className="mt-5 space-y-5"><div><FieldLabel htmlFor="service-channel" required>Où souhaitez-vous être servi ?</FieldLabel><div className="grid sm:grid-cols-2 gap-3">{channels.map((item) => { const Icon = item.icon; return <button type="button" key={item.id} onClick={() => setChannel(item.id)} className={`p-3 rounded-xl border text-left cursor-pointer ${channel === item.id ? 'border-[#6D00D9] bg-[#F7ECFF]' : 'border-[#E8DEF2]'}`}><span className="flex items-center gap-2 text-sm font-semibold text-[#25005B]"><Icon className="w-4 h-4" />{item.label}</span><span className="block mt-1 text-xs text-[#5C5170]">{item.description}</span></button>; })}</div></div>{selectedService?.requiresDevice ? <div><FieldLabel htmlFor="service-device" required>Quel appareil est concerné ?</FieldLabel><SelectInput id="service-device" value={deviceId} error={Boolean(fieldErrors.device)} onChange={(event) => setDeviceId(event.target.value)}><option value="">Choisir un appareil</option>{devices.map((device) => <option key={device.id} value={device.id}>{device.brand} {device.model}</option>)}</SelectInput>{devices.length === 0 ? <InlineFeedback tone="info" title="Aucun appareil enregistré" message="Ajoutez d’abord votre smartphone dans la rubrique Compte pour continuer." /> : null}{fieldErrors.device ? <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.device}</p> : null}</div> : null}<div><FieldLabel htmlFor="service-title" required>En une phrase, que se passe-t-il ?</FieldLabel><TextInput id="service-title" value={title} error={Boolean(fieldErrors.title)} onChange={(event) => setTitle(event.target.value)} placeholder="Ex. Mon téléphone redémarre tout seul" />{fieldErrors.title ? <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.title}</p> : null}</div><div><FieldLabel htmlFor="service-description" required>Décrivez le problème</FieldLabel><TextArea id="service-description" value={description} error={Boolean(fieldErrors.description)} onChange={(event) => setDescription(event.target.value)} placeholder="Depuis quand ? Que se passe-t-il exactement ?" />{fieldErrors.description ? <p className="mt-1 text-xs text-[#BE123C]">{fieldErrors.description}</p> : null}</div></div><div className="mt-6 flex flex-col-reverse sm:flex-row justify-between gap-3"><Button variant="ghost" onClick={() => setStep(1)}>Retour</Button><Button variant="primary" onClick={next} iconRight={<ArrowRight className="w-4 h-4" />}>Vérifier ma demande</Button></div></SurfaceCard> : <SurfaceCard><h2 className="text-lg font-bold text-[#25005B]">Vérifiez avant l’envoi</h2><p className="mt-1 text-sm text-[#5C5170]">Vous pourrez suivre la demande depuis votre espace. Aucun paiement n’est demandé à cette étape.</p><div className="mt-5 rounded-2xl bg-[#FBF8FE] p-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-[#5C5170]">Service</span><strong className="text-[#25005B]">{selectedService?.name}</strong></div><div className="flex justify-between gap-4"><span className="text-[#5C5170]">Canal</span><strong className="text-[#25005B]">{channel === 'HOME' ? 'À domicile' : 'En boutique'}</strong></div><div><span className="text-[#5C5170]">Demande</span><p className="mt-1 font-semibold text-[#0D0920]">{title}</p><p className="mt-1 text-[#5C5170]">{description}</p></div></div>{fieldErrors.form ? <p className="mt-3 text-xs text-[#BE123C]">{fieldErrors.form}</p> : null}<div className="mt-6 flex flex-col-reverse sm:flex-row justify-between gap-3"><Button variant="ghost" onClick={() => setStep(2)}>Modifier</Button><Button variant="primary" loading={submitting} onClick={() => void submit()}>Envoyer ma demande</Button></div></SurfaceCard>}
      <p className="flex items-center gap-1.5 text-xs text-[#7A6E8F]"><MapPin className="w-3.5 h-3.5" />Pour un service à domicile, votre adresse et position seront demandées ensuite de façon sécurisée.</p>
    </div>}
  </AppShell>;
}
