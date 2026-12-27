'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { adminApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { ClientSummary } from '@/lib/types/openapi-v1';
import { formatDateFr, formatUsd } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { StatusLabel, SurfaceCard, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminClientsPage() {
  const { scenarioTick } = useApp();
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.listClients();
      setClients(list);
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

  const filtered = clients.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell
      mode="admin"
      title="Répertoire clients"
      subtitle="Accès aux profils autorisés par la politique de sécurité serveur. Montants cumulés affichés en USD."
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : clients.length === 0 ? (
        <EmptyStateView
          title="Aucun client retourné"
          description="Aucun compte client n’est disponible pour ce filtre."
          icon={<Users className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-[#7A6E8F] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher nom, e-mail, ville..."
              className="pl-10"
            />
          </div>

          <SurfaceCard className="p-0 overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#E8DEF2] text-left text-xs text-[#7A6E8F] bg-[#FBF8FE]">
                  <th className="py-3.5 px-5 font-medium">Client</th>
                  <th className="py-3.5 px-4 font-medium">Ville</th>
                  <th className="py-3.5 px-4 font-medium text-right">Appareils</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actifs</th>
                  <th className="py-3.5 px-4 font-medium text-right">Total facturé (USD)</th>
                  <th className="py-3.5 px-5 font-medium">Statut</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b last:border-b-0 border-[#F2EAF8] hover:bg-[#FBF8FE]">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-[#0D0920]">{c.fullName}</p>
                      <p className="text-xs text-[#7A6E8F]">
                        {c.email} · {c.phone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#4B405E]">
                      <p>{c.city}</p>
                      <p className="text-[11px] text-[#7A6E8F] tabular-nums">
                        Inscrit le {formatDateFr(c.createdAt)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0D0920]">
                      {c.deviceCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0D0920]">
                      {c.activeDossierCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#25005B]">
                      {formatUsd(c.totalSpentUsd)}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusLabel
                        label={
                          c.accountStatus === 'active'
                            ? 'Actif'
                            : c.accountStatus === 'suspended'
                              ? 'Suspendu'
                              : 'Clôturé'
                        }
                        tone={
                          c.accountStatus === 'active'
                            ? 'success'
                            : c.accountStatus === 'suspended'
                              ? 'danger'
                              : 'neutral'
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>
        </div>
      )}
    </AppShell>
  );
}
