'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Clock3, MessageSquare } from 'lucide-react';
import { serviceRequestsApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { ServiceRequestRecord } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, LoadingGrid } from '@/components/ui/state-views';
import { HomeServicePanel } from '@/components/features/home-service-panel';

export default function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { scenarioTick } = useApp();
  const [request, setRequest] = useState<ServiceRequestRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { const { id } = await params; const items = await serviceRequestsApi.list(); const found = items.find((item) => item.id === id); if (!found) throw new Error('Demande introuvable.'); setRequest(found); }
    catch (err) { setError(err); } finally { setLoading(false); }
  }, [params]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load, scenarioTick]);
  return <AppShell mode="client" title="Détail de ma demande" subtitle="Suivez l’état communiqué par l’équipe MonarQue Mobile Center." action={<Link href="/interventions"><Button variant="ghost" iconLeft={<ArrowLeft className="w-4 h-4" />}>Mes demandes</Button></Link>}>
    {loading ? <LoadingGrid rows={2} /> : error ? <ApiErrorView error={error} onRetry={load} backHref="/interventions" /> : request ? <div className="max-w-2xl mx-auto space-y-5"><SurfaceCard><div className="flex items-start justify-between gap-4"><div><p className="text-xs text-[#7A6E8F]">{request.service?.name ?? 'Service demandé'} · {request.channel === 'HOME' ? 'À domicile' : 'En boutique'}</p><h2 className="mt-1 text-xl font-bold text-[#25005B]">{request.title}</h2></div><StatusLabel label={request.clientStatus.label} tone="brand" /></div><p className="mt-5 text-sm text-[#4B405E] leading-relaxed">{request.problemDescription}</p></SurfaceCard><HomeServicePanel request={request} /><SurfaceCard><h2 className="font-bold text-[#25005B]">Prochaine étape</h2><div className="mt-4 flex gap-3"><div className="w-9 h-9 rounded-xl bg-[#F7ECFF] text-[#6D00D9] flex items-center justify-center shrink-0"><Clock3 className="w-4 h-4" /></div><div><p className="font-semibold text-[#0D0920]">{request.clientStatus.nextAction === 'WAIT_FOR_MMC' ? 'L’équipe MMC examine votre demande' : request.clientStatus.nextAction}</p><p className="mt-1 text-sm text-[#5C5170]">Vous recevrez la prochaine information dans cet espace et par notification.</p></div></div><div className="mt-5 flex flex-wrap gap-3"><Link href="/messages"><Button variant="outline" iconLeft={<MessageSquare className="w-4 h-4" />}>Écrire à MMC</Button></Link><Link href="/interventions"><Button variant="ghost" iconLeft={<CheckCircle2 className="w-4 h-4" />}>Retour à mes demandes</Button></Link></div></SurfaceCard></div> : null}
  </AppShell>;
}
