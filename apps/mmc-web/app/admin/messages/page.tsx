'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { messagesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import type { PrivateThread } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { MessageThread } from '@/components/features/message-thread';

export default function AdminMessagesPage() {
  const { scenarioTick, role, setRole } = useApp();
  const [thread, setThread] = useState<PrivateThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await messagesApi.getThread('support');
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

  return (
    <AppShell
      mode="admin"
      title="Messagerie support"
      subtitle={`Session active : ${ROLE_LABELS[role]}. Les techniciens ne voient pas les conversations client si l’API refuse la permission.`}
      action={
        <div className="flex items-center gap-2">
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
          onSendMessage={(body, idempotencyKey, attachmentName, simulateFail) =>
            messagesApi.send(body, idempotencyKey, attachmentName, simulateFail)
          }
        />
      )}
    </AppShell>
  );
}
