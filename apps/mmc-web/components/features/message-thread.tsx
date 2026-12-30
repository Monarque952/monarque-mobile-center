'use client';

import React, { useState } from 'react';
import { Paperclip, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import { shouldUseMocks } from '@/lib/api/config';
import type { PrivateThread, ThreadMessage } from '@/lib/types/openapi-v1';
import { SCAN_STATUS_META, formatBytes } from '@/lib/labels';
import { formatDateFr } from '@/lib/design-tokens';
import { AvatarMonogram, Button, StatusLabel, SurfaceCard, TextArea } from '@/components/ui/primitives';

export function MessageThread({
  thread,
  onSendMessage,
  onDownloadAttachment,
  isStaff = false,
}: {
  thread: PrivateThread;
    onSendMessage: (body: string, idempotencyKey: string, attachment?: File, simulateFail?: boolean) => Promise<ThreadMessage>;
  onDownloadAttachment?: (id: string, fileName: string) => Promise<void>;
  isStaff?: boolean;
}) {
  const [messages, setMessages] = useState<ThreadMessage[]>(thread.messages);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<File | undefined>();
  const [simulateNextFail, setSimulateNextFail] = useState(false);
  const [sending, setSending] = useState(false);

  const sendWithKey = async (body: string, idempotencyKey: string, file?: File, failOnce = false) => {
    const optimisticId = `tmp-${idempotencyKey}`;
    setMessages((prev) => {
      const exists = prev.some((m) => m.idempotencyKey === idempotencyKey);
      if (exists) {
        return prev.map((m) =>
          m.idempotencyKey === idempotencyKey
            ? { ...m, deliveryStatus: 'SENDING', errorMessage: undefined }
            : m
        );
      }
      return [
        ...prev,
        {
          id: optimisticId,
          threadId: thread.id,
          clientId: thread.clientId,
          senderId: 'me',
          senderName: isStaff ? 'Vous — équipe MMC' : 'Vous',
          senderRole: isStaff ? 'support' : 'client',
          body,
          createdAt: new Date().toISOString(),
          deliveryStatus: 'SENDING',
          idempotencyKey,
          attachments: file
            ? [
                {
                  id: `tmp-att-${idempotencyKey}`,
                  fileName: file.name,
                  sizeBytes: file.size,
                  mimeType: file.type,
                  scanStatus: 'QUARANTINED',
                  uploadedAt: new Date().toISOString(),
                  senderName: isStaff ? 'Vous — équipe MMC' : 'Vous',
                },
              ]
            : [],
        },
      ];
    });

    setSending(true);
    try {
      const sent = await onSendMessage(body, idempotencyKey, file, failOnce);
      setMessages((prev) =>
        prev.map((m) => (m.idempotencyKey === idempotencyKey ? sent : m))
      );
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.idempotencyKey === idempotencyKey
            ? {
                ...m,
                deliveryStatus: 'FAILED',
                errorMessage:
                  err instanceof Error
                    ? err.message
                    : 'Échec réseau. Cliquez sur Réessayer (idempotent).',
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    const key = `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const file = attachment;
    const failOnce = simulateNextFail;
    setDraft('');
    setAttachment(undefined);
    setSimulateNextFail(false);
    await sendWithKey(cleaned, key, file, failOnce);
  };

  return (
    <SurfaceCard className="p-0 overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E8DEF2] bg-[#FBF8FE] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#25005B]">
            Conversation privée — {thread.clientName}
          </h2>
          <p className="text-xs text-[#5C5170] mt-0.5">
            Fil unique par client · Pièces jointes placées en quarantaine avant scan antivirus
          </p>
        </div>
        <span className="text-xs text-[#7A6E8F] tabular-nums">
          {messages.length} message{messages.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="p-5 space-y-5 max-h-[520px] overflow-y-auto" aria-live="polite">
        {messages.length === 0 ? (
          <p className="text-sm text-[#5C5170] text-center py-8">
            Aucun message échangé pour le moment. {isStaff ? 'Répondez au client ci-dessous.' : 'Écrivez à l’équipe MonarQue Mobile Center ci-dessous.'}
          </p>
        ) : (
          messages.map((msg) => {
            const isClient = msg.senderRole === 'client';
            return (
              <div
                key={msg.idempotencyKey}
                className={`flex gap-3 ${isClient ? 'justify-end' : 'justify-start'}`}
              >
                {!isClient ? <AvatarMonogram name={msg.senderName} size="sm" /> : null}
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 border ${
                    isClient
                      ? 'bg-[#F7ECFF] border-[#E8DEF2] text-[#0D0920]'
                      : 'bg-white border-[#E8DEF2] text-[#0D0920]'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs mb-1">
                    <span className="font-semibold text-[#25005B]">{msg.senderName}</span>
                    <span className="text-[#7A6E8F] tabular-nums">
                      {formatDateFr(msg.createdAt, true)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.body}</p>

                  {msg.attachments.length > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      {msg.attachments.map((att) => {
                        const scanMeta = SCAN_STATUS_META[att.scanStatus];
                        return (
                          <div
                            key={att.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#E8DEF2] px-3 py-2 text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0 font-medium text-[#0D0920]">
                              <Paperclip className="w-3.5 h-3.5 text-[#7A6E8F] shrink-0" aria-hidden="true" />
                              <span className="truncate">{att.fileName}</span>
                              <span className="text-[#7A6E8F] font-mono tabular-nums shrink-0">
                                ({formatBytes(att.sizeBytes)})
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-2">
                              <StatusLabel label={scanMeta.label} tone={scanMeta.tone} />
                              {onDownloadAttachment && att.scanStatus === 'CLEAN' ? (
                                <button type="button" onClick={() => void onDownloadAttachment(att.id, att.fileName)} className="font-semibold text-[#6D00D9] hover:underline">Télécharger</button>
                              ) : null}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#7A6E8F] font-mono">
                      {msg.deliveryStatus === 'SENDING'
                        ? 'Envoi en cours...'
                        : msg.deliveryStatus === 'FAILED'
                          ? 'Échec d’envoi'
                          : 'Envoyé'}
                    </span>
                    {msg.deliveryStatus === 'FAILED' ? (
                      <button
                        type="button"
                        onClick={() =>
                          sendWithKey(
                            msg.body,
                            msg.idempotencyKey,
                            undefined,
                            false
                          )
                        }
                        className="inline-flex items-center gap-1 font-semibold text-[#6D00D9] hover:underline cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Réessayer (idempotent)</span>
                      </button>
                    ) : null}
                  </div>
                  {msg.errorMessage ? (
                    <p className="mt-1 text-xs text-[#BE123C]">{msg.errorMessage}</p>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5 border-t border-[#E8DEF2] bg-[#FBF8FE] space-y-3">
        <label htmlFor="message-draft" className="sr-only">
          Votre message à l’équipe MonarQue Mobile Center
        </label>
        <TextArea
          id="message-draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Écrire un message à l’équipe support..."
          className="min-h-[88px] bg-white"
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#4B405E] cursor-pointer">
              <Paperclip className="w-3.5 h-3.5 text-[#6D00D9]" aria-hidden="true" />
              <input
                type="file"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  setAttachment(f);
                }}
              />
              <span className="hover:underline">
                {attachment ? `Joint : ${attachment.name}` : 'Joindre un fichier (quarantaine)'}
              </span>
            </label>
            {shouldUseMocks() ? (
              <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5170] cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateNextFail}
                  onChange={(e) => setSimulateNextFail(e.target.checked)}
                  className="rounded border-[#D4C2E8]"
                />
                <ShieldAlert className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                <span>Simuler un échec réseau</span>
              </label>
            ) : null}
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={!draft.trim() || sending}
            loading={sending}
            iconRight={<Send className="w-4 h-4" />}
          >
            Envoyer
          </Button>
        </div>
      </form>
    </SurfaceCard>
  );
}
