'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { adminApi, messagesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import type { ClientSummary, PrivateThread } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { MessageThread } from '@/components/features/message-thread';

export default function AdminMessagesPage() {
  const { scenarioTick, role, setRole, liveApi } = useApp();
  const [thread, setThread] = useState<PrivateThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [clientId, setClientId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const availableClients = await adminApi.listClients();
      setClients(availableClients);
      const selectedClientId = clientId || availableClients[0]?.id;
      if (!selectedClientId) {
        setThread(null);
        return;
      }
      setClientId(selectedClientId);
      const data = await messagesApi.getThread('support', selectedClientId);
      setThread(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  return (
    <AppShell
      mode="admin"
      title="Messagerie support"
      subtitle={`Session active : ${ROLE_LABELS[role]}. Les techniciens ne voient pas les conversations client si l’API refuse la permission.`}
      action={
        <div className="flex items-center gap-2">
          <select
            aria-label="Client de la conversation"
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
            className="rounded-xl border border-[#E8DEF2] bg-white px-3 py-2 text-sm"
          >
            <option value="">Sélectionner un client</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.fullName || client.id}</option>)}
          </select>
          {!liveApi ? (
            <>
              <Button
                variant={role === 'technician' ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setRole('technician')}
              >
                Tester rôle Technicien
              </Button>
              <Button
                variant={role === 'support' ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => setRole('support')}
              >
                Tester rôle Support
              </Button>
            </>
          ) : null}
        </div>
      }
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" backLabel="Retour à la console" />
      ) : !thread ? (
        <EmptyStateView
          title="Aucune conversation support"
          description="Aucun fil privé accessible."
          icon={<MessageSquare className="w-6 h-6" />}
        />
      ) : (
        <MessageThread
          key={`${thread.id}-${role}-${scenarioTick}`}
          thread={thread}
          onSendMessage={(body, idempotencyKey, attachment, simulateFail) =>
            messagesApi.send(body, idempotencyKey, attachment, simulateFail, 'support', clientId)
          }
          onDownloadAttachment={async (attachmentId, fileName) => {
            const blob = await messagesApi.downloadAttachment(attachmentId, 'support');
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            link.click();
            URL.revokeObjectURL(url);
          }}
        />
      )}
    </AppShell>
  );
}
