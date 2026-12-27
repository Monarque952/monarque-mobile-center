'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { adminApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { OutboxRecord } from '@/lib/types/openapi-v1';
import { OUTBOX_STATUS_META } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminNotificationsOutboxPage() {
  const { scenarioTick } = useApp();
  const [records, setRecords] = useState<OutboxRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.listOutbox();
      setRecords(list);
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

  return (
    <AppShell
      mode="admin"
      title="Notifications & outbox"
      subtitle="Suivi des envois transactionnels émis par le backend. Aucun fournisseur SMS ou e-mail réel n’est branché dans cette version."
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : records.length === 0 ? (
        <EmptyStateView
          title="Outbox vide"
          description="Aucune notification transactionnelle en attente ou traitée."
          icon={<Send className="w-6 h-6" />}
        />
      ) : (
        <SurfaceCard className="p-0 overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-[#E8DEF2] text-left text-xs text-[#7A6E8F] bg-[#FBF8FE]">
                <th className="py-3.5 px-5 font-medium">Canal & modèle</th>
                <th className="py-3.5 px-4 font-medium">Destinataire</th>
                <th className="py-3.5 px-4 font-medium text-right">Tentatives</th>
                <th className="py-3.5 px-4 font-medium">Dernière tentative</th>
                <th className="py-3.5 px-5 font-medium">Statut</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => {
                const meta = OUTBOX_STATUS_META[rec.status];
                return (
                  <tr
                    key={rec.id}
                    className="border-b last:border-b-0 border-[#F2EAF8] hover:bg-[#FBF8FE]"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-mono text-xs font-semibold text-[#25005B]">
                        {rec.channel} · {rec.template}
                      </p>
                      {rec.errorSummary ? (
                        <p className="text-xs text-[#BE123C] mt-0.5">{rec.errorSummary}</p>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-[#0D0920]">{rec.recipientLabel}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#4B405E]">
                      {rec.attempts}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#5C5170] tabular-nums">
                      {formatDateFr(rec.lastAttemptAt, true)}
                    </td>
                    <td className="py-3.5 px-5">
                      <StatusLabel label={meta.label} tone={meta.tone} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </SurfaceCard>
      )}
    </AppShell>
  );
}
