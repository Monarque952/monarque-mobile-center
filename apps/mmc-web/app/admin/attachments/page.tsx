'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { adminApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { MessageAttachment } from '@/lib/types/openapi-v1';
import { SCAN_STATUS_META, formatBytes } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

export default function AdminAttachmentsPage() {
  const { scenarioTick, announce } = useApp();
  const [items, setItems] = useState<MessageAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminApi.listAttachments();
      setItems(list);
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

  const scan = async (id: string, scanStatus: 'SAFE' | 'REJECTED') => {
    setBusyId(id);
    try {
      const updated = await adminApi.scanAttachment(id, scanStatus);
      setItems((previous) => previous.map((item) => item.id === id ? { ...item, ...updated } : item));
      announce({ tone: 'success', title: 'Résultat de scan enregistré', description: scanStatus === 'SAFE' ? 'La pièce jointe est maintenant téléchargeable.' : 'La pièce jointe reste bloquée.' });
    } catch (err) {
      announce({ tone: 'error', title: 'Scan non enregistré', description: err instanceof Error ? err.message : 'Erreur serveur.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      mode="admin"
      title="Pièces jointes & statut de scan"
      subtitle="Suivez l’état antivirus et la quarantaine de tous les fichiers déposés par les clients ou l’atelier."
    >
      {loading ? (
        <LoadingGrid rows={4} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : items.length === 0 ? (
        <EmptyStateView
          title="Aucune pièce jointe"
          description="La file d’analyse antivirus est vide."
          icon={<Paperclip className="w-6 h-6" />}
        />
      ) : (
        <SurfaceCard className="p-0 overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E8DEF2] text-left text-xs text-[#7A6E8F] bg-[#FBF8FE]">
                <th className="py-3.5 px-5 font-medium">Fichier</th>
                <th className="py-3.5 px-4 font-medium">Dossier</th>
                <th className="py-3.5 px-4 font-medium">Déposé par</th>
                <th className="py-3.5 px-4 font-medium text-right">Taille</th>
                <th className="py-3.5 px-5 font-medium">Statut de scan</th>
              </tr>
            </thead>
            <tbody>
              {items.map((att) => {
                const meta = SCAN_STATUS_META[att.scanStatus];
                return (
                  <tr
                    key={att.id}
                    className="border-b last:border-b-0 border-[#F2EAF8] hover:bg-[#FBF8FE]"
                  >
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-[#0D0920]">{att.fileName}</p>
                      <p className="text-[11px] text-[#7A6E8F] font-mono">{att.mimeType}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#25005B]">
                      {att.dossierReference ?? '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#4B405E]">
                      <p>{att.senderName}</p>
                      <p className="text-[11px] text-[#7A6E8F] tabular-nums">
                        {formatDateFr(att.uploadedAt, true)}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#4B405E]">
                      {formatBytes(att.sizeBytes)}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLabel label={meta.label} tone={meta.tone} />
                        {att.scanStatus === 'QUARANTINED' ? (
                          <>
                            <Button size="sm" variant="outline" loading={busyId === att.id} onClick={() => void scan(att.id, 'SAFE')}>Autoriser</Button>
                            <Button size="sm" variant="danger" loading={busyId === att.id} onClick={() => void scan(att.id, 'REJECTED')}>Bloquer</Button>
                          </>
                        ) : null}
                      </div>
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
