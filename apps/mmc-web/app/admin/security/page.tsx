'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { StaffAccountRecord } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminSecurityPage() {
  const { scenarioTick, announce } = useApp();
  const [accounts, setAccounts] = useState<StaffAccountRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => { setLoading(true); setError(null); try { setAccounts(await adminApi.listAccounts()); } catch (err) { setError(err); } finally { setLoading(false); } }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load, scenarioTick]);
  const suspend = async (account: StaffAccountRecord) => { setBusy(account.id); try { await adminApi.suspendAccount(account.id); announce({ tone: 'success', title: 'Compte suspendu', description: `${account.displayName} ne pourra plus ouvrir de session.` }); await load(); } catch (err) { announce({ tone: 'error', title: 'Suspension refusée', description: err instanceof Error ? err.message : 'Erreur serveur.' }); } finally { setBusy(null); } };
  return <AppShell mode="admin" title="Sécurité des comptes" subtitle="Les rôles, statuts et suspensions restent décidés et contrôlés par l’API MMC.">
    {loading ? <LoadingGrid rows={4} /> : error ? <ApiErrorView error={error} onRetry={load} backHref="/admin" /> : accounts.length === 0 ? <EmptyStateView title="Aucun compte retourné" description="La politique serveur n’a retourné aucun compte administrable." icon={<ShieldCheck className="w-6 h-6" />} /> : <SurfaceCard className="p-0 overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b border-[#E8DEF2] bg-[#FBF8FE] text-left text-xs text-[#7A6E8F]"><th className="p-4">Compte</th><th className="p-4">Type</th><th className="p-4">Rôles</th><th className="p-4">Statut</th><th className="p-4">Action</th></tr></thead><tbody>{accounts.map((account) => <tr key={account.id} className="border-b border-[#F2EAF8]"><td className="p-4"><p className="font-semibold text-[#25005B]">{account.displayName}</p><p className="text-xs text-[#7A6E8F]">{account.email ?? 'Email non renseigné'}</p></td><td className="p-4 text-[#5C5170]">{account.kind === 'STAFF' ? 'Équipe' : 'Client'}</td><td className="p-4 text-xs font-mono text-[#5C5170]">{account.roles.join(', ')}</td><td className="p-4"><StatusLabel label={account.status === 'ACTIVE' ? 'Actif' : account.status === 'SUSPENDED' ? 'Suspendu' : 'Clôturé'} tone={account.status === 'ACTIVE' ? 'success' : account.status === 'SUSPENDED' ? 'danger' : 'neutral'} /></td><td className="p-4">{account.status === 'ACTIVE' ? <Button size="sm" variant="danger" loading={busy === account.id} onClick={() => void suspend(account)}>Suspendre</Button> : <span className="text-xs text-[#7A6E8F]">Aucune action</span>}</td></tr>)}</tbody></table></SurfaceCard>}
  </AppShell>;
}
