'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { messagesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { PrivateThread } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { MessageThread } from '@/components/features/message-thread';

export default function MessagesPage() {
  const { scenarioTick } = useApp();
  const [thread, setThread] = useState<PrivateThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await messagesApi.getThread('client');
      setThread(data);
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

  useEffect(() => messagesApi.subscribeEvents('client', () => { void load(); }), [load]);

  return (
    <AppShell
      mode="client"
      title="Messagerie privée"
      subtitle="Échangez directement avec l’équipe MonarQue Mobile Center. Les pièces jointes transitent en quarantaine jusqu’à la fin du scan."
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : !thread ? (
        <EmptyStateView
          title="Messagerie indisponible"
          description="Aucun fil privé n’a été retourné pour votre session."
          icon={<MessageSquare className="w-6 h-6" />}
        />
      ) : (
        <MessageThread
          key={`${thread.id}-${scenarioTick}`}
          thread={thread}
          onSendMessage={(body, idempotencyKey, attachment, simulateFail) =>
            messagesApi.send(body, idempotencyKey, attachment, simulateFail)
          }
          onDownloadAttachment={async (attachmentId, fileName) => {
            const blob = await messagesApi.downloadAttachment(attachmentId);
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
