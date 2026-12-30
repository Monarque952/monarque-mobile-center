'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Search, UsersRound } from 'lucide-react';
import { messagesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import type { ConversationAgent, ConversationInboxItem, ConversationStatus, PrivateThread, StaffConversationDetail } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { MessageThread } from '@/components/features/message-thread';

const statusLabels: Record<ConversationStatus, string> = { OPEN: 'Ouvert', WAITING_CUSTOMER: 'En attente client', WAITING_MMC: 'À traiter', RESOLVED: 'Résolu', ARCHIVED: 'Archivé' };

function ContextLinks({ title, items }: { title: string; items: Array<{ id: string; label: string; status: string; href: string }> }) {
  if (items.length === 0) return null;
  return <div><p className="text-[11px] font-semibold uppercase tracking-wide text-[#7A6E8F]">{title}</p><div className="mt-1 space-y-1">{items.slice(0, 4).map((item) => <Link key={item.id} href={item.href} className="block rounded-lg border border-[#E8DEF2] px-2 py-1.5 text-xs hover:bg-[#FBF8FE]"><span className="font-semibold text-[#4C008F]">{item.label}</span><span className="ml-1 text-[#7A6E8F]">· {item.status}</span></Link>)}</div></div>;
}

export default function AdminMessagesPage() {
  const { scenarioTick, role, setRole, liveApi } = useApp();
  const [items, setItems] = useState<ConversationInboxItem[]>([]);
  const [agents, setAgents] = useState<ConversationAgent[]>([]);
  const [detail, setDetail] = useState<StaffConversationDetail | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | 'unread' | 'mine' | 'unassigned'>('all');
  const [status, setStatus] = useState<ConversationStatus | ''>('');
  const [noteDraft, setNoteDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [response, availableAgents] = await Promise.all([
        messagesApi.listStaffConversations({ status: status || undefined, unread: scope === 'unread', assignedTo: scope === 'mine' ? 'mine' : scope === 'unassigned' ? 'unassigned' : undefined, q: query }),
        messagesApi.listConversationAgents(),
      ]);
      setItems(response.items); setAgents(availableAgents);
      if (!selectedId && response.items[0]) setSelectedId(response.items[0].id);
      if (selectedId && !response.items.some((item) => item.id === selectedId)) setSelectedId(response.items[0]?.id ?? '');
    } catch (err) { setError(err); } finally { setLoading(false); }
  }, [query, scope, selectedId, status]);

  const loadDetail = useCallback(async (id: string) => {
    if (!id) { setDetail(null); return; }
    setDetailLoading(true);
    try { const next = await messagesApi.getStaffConversation(id); setDetail(next); await messagesApi.markStaffConversationRead(id); setItems((current) => current.map((item) => item.id === id ? { ...item, unreadCount: 0 } : item)); }
    catch (err) { setError(err); } finally { setDetailLoading(false); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => void loadInbox(), 0); return () => window.clearTimeout(timer); }, [loadInbox, scenarioTick]);
  useEffect(() => { const timer = window.setTimeout(() => void loadDetail(selectedId), 0); return () => window.clearTimeout(timer); }, [loadDetail, selectedId]);
  useEffect(() => { const timer = window.setInterval(() => void loadInbox(), 15000); return () => window.clearInterval(timer); }, [loadInbox]);
  useEffect(() => messagesApi.subscribeEvents('staff', () => { void loadInbox(); if (selectedId) void loadDetail(selectedId); }), [loadInbox, loadDetail, selectedId]);

  const thread = useMemo<PrivateThread | null>(() => detail ? { id: detail.conversation.id, clientId: detail.client.id, clientName: detail.client.displayName, unreadCount: detail.unreadCount, lastMessageAt: detail.conversation.updatedAt, messages: detail.messages } : null, [detail]);

  const updateAssignment = async (assignedAgentId: string) => { if (!detail) return; setSaving(true); try { await messagesApi.assignStaffConversation(detail.conversation.id, assignedAgentId || null); await loadDetail(detail.conversation.id); await loadInbox(); } catch (err) { setError(err); } finally { setSaving(false); } };
  const updateStatus = async (nextStatus: ConversationStatus) => { if (!detail) return; setSaving(true); try { await messagesApi.setStaffConversationStatus(detail.conversation.id, nextStatus); await loadDetail(detail.conversation.id); await loadInbox(); } catch (err) { setError(err); } finally { setSaving(false); } };
  const addNote = async () => { if (!detail || !noteDraft.trim()) return; setSaving(true); try { const note = await messagesApi.addConversationNote(detail.conversation.id, noteDraft.trim()); setDetail((current) => current ? { ...current, notes: [...current.notes, note] } : current); setNoteDraft(''); } catch (err) { setError(err); } finally { setSaving(false); } };

  return (
    <AppShell mode="admin" title="Messagerie support" subtitle={`Boîte équipe · session ${ROLE_LABELS[role]} · actualisation automatique toutes les 15 secondes`} action={!liveApi ? <div className="flex items-center gap-2"><Button variant="outline" size="sm" onClick={() => setRole('technician')}>Tester technicien</Button><Button variant="outline" size="sm" onClick={() => setRole('support')}>Tester support</Button></div> : undefined}>
      {loading && !items.length ? <LoadingGrid rows={3} /> : error && !items.length ? <ApiErrorView error={error} onRetry={loadInbox} backHref="/admin" backLabel="Retour à la console" /> : (
        <div className="grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)_280px] items-start">
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="p-4 border-b border-[#E8DEF2]"><h2 className="font-bold text-[#25005B]">Boîte équipe</h2><p className="text-xs text-[#7A6E8F] mt-1">{items.length} conversation{items.length > 1 ? 's' : ''}</p></div>
            <div className="p-3 space-y-2 border-b border-[#E8DEF2]"><label className="relative block"><Search className="absolute left-3 top-2.5 w-4 h-4 text-[#7A6E8F]" aria-hidden="true" /><input aria-label="Rechercher une conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Client, e-mail, téléphone" className="w-full rounded-xl border border-[#E8DEF2] bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-[#6D00D9]" /></label><select aria-label="Filtrer par statut" value={status} onChange={(event) => setStatus(event.target.value as ConversationStatus | '')} className="w-full rounded-xl border border-[#E8DEF2] bg-white px-3 py-2 text-xs"><option value="">Tous les statuts</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select aria-label="Filtrer les conversations" value={scope} onChange={(event) => setScope(event.target.value as typeof scope)} className="w-full rounded-xl border border-[#E8DEF2] bg-white px-3 py-2 text-xs"><option value="all">Toutes les conversations</option><option value="unread">Non lues</option><option value="mine">Miennes</option><option value="unassigned">Non attribuées</option></select></div>
            <div className="max-h-[620px] overflow-y-auto divide-y divide-[#F0E8F6]">{items.map((item) => <button type="button" key={item.id} onClick={() => setSelectedId(item.id)} className={`w-full text-left p-3 hover:bg-[#FBF8FE] ${item.id === selectedId ? 'bg-[#F7ECFF] border-l-4 border-[#6D00D9]' : ''}`}><div className="flex items-start gap-2"><div className="w-8 h-8 rounded-full bg-[#EBD8FF] text-[#4C008F] flex items-center justify-center text-xs font-bold shrink-0">{item.client.displayName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div><div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><span className="font-semibold text-sm text-[#25005B] truncate">{item.client.displayName}</span>{item.unreadCount > 0 ? <span className="rounded-full bg-[#E9005B] text-white text-[10px] px-1.5 py-0.5">{item.unreadCount}</span> : null}</div><p className="text-[11px] text-[#7A6E8F] truncate">{item.lastMessage?.body || 'Aucun message'}</p><span className="text-[10px] text-[#7A6E8F]">{statusLabels[item.status]}</span></div></div></button>)}</div>
            {!items.length ? <EmptyStateView title="Aucune conversation" description="Les conversations client apparaîtront ici." icon={<MessageSquare className="w-6 h-6" />} /> : null}
          </SurfaceCard>
          <div className="min-w-0">{detailLoading && !thread ? <LoadingGrid rows={2} /> : thread ? <MessageThread key={`${thread.id}-${thread.messages.length}`} thread={thread} isStaff onSendMessage={(body, idempotencyKey, attachment, simulateFail) => messagesApi.send(body, idempotencyKey, attachment, simulateFail, 'support', detail?.client.id)} onDownloadAttachment={async (attachmentId, fileName) => { const blob = await messagesApi.downloadAttachment(attachmentId, 'support'); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = fileName; link.click(); URL.revokeObjectURL(url); }} /> : <EmptyStateView title="Sélectionnez une conversation" description="Choisissez un client dans la boîte équipe." icon={<UsersRound className="w-6 h-6" />} />}</div>
          <SurfaceCard className="p-4 space-y-5"><div><p className="text-xs uppercase tracking-wide text-[#7A6E8F]">Contexte client</p>{detail ? <><h2 className="mt-1 font-bold text-[#25005B]">{detail.client.displayName}</h2><div className="mt-3 space-y-1 text-xs text-[#5C5170]"><p>{detail.client.email || 'E-mail non renseigné'}</p><p>{detail.client.phone || 'Téléphone non renseigné'}</p><p>{detail.client.city || 'Ville non renseignée'}</p></div>{detail.client.context ? <div className="mt-4 space-y-3"><ContextLinks title="Dossiers" items={detail.client.context.cases} /><ContextLinks title="Rendez-vous" items={detail.client.context.appointments} /><ContextLinks title="Devis" items={detail.client.context.quotes} /><ContextLinks title="Garantie / SAV" items={detail.client.context.warranties} /></div> : null}</> : <p className="mt-2 text-sm text-[#7A6E8F]">Aucune conversation sélectionnée.</p>}</div>{detail ? <><label className="block text-xs font-semibold text-[#5C5170]">Statut<select disabled={saving} value={detail.conversation.status} onChange={(event) => void updateStatus(event.target.value as ConversationStatus)} className="mt-1 w-full rounded-xl border border-[#E8DEF2] bg-white px-3 py-2 text-sm">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="block text-xs font-semibold text-[#5C5170]">Attribué à<select disabled={saving} value={detail.conversation.assignedAgentId || ''} onChange={(event) => void updateAssignment(event.target.value)} className="mt-1 w-full rounded-xl border border-[#E8DEF2] bg-white px-3 py-2 text-sm"><option value="">Non attribué</option>{agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.displayName}</option>)}</select></label><div className="border-t border-[#E8DEF2] pt-4"><h3 className="text-sm font-bold text-[#25005B]">Notes internes</h3><p className="text-[11px] text-[#7A6E8F] mt-1">Visibles par l’équipe uniquement.</p><div className="mt-3 space-y-2 max-h-40 overflow-y-auto">{detail.notes.map((note) => <div key={note.id} className="rounded-xl bg-[#FBF8FE] p-2 text-xs"><p className="font-semibold text-[#4C008F]">{note.authorName}</p><p className="mt-1 text-[#5C5170] whitespace-pre-wrap">{note.body}</p></div>)}</div><textarea aria-label="Nouvelle note interne" value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} placeholder="Ajouter une note à l’équipe…" className="mt-3 min-h-20 w-full rounded-xl border border-[#E8DEF2] p-3 text-xs" /><Button size="sm" className="mt-2 w-full" disabled={saving || !noteDraft.trim()} onClick={() => void addNote()}>Ajouter la note</Button></div></> : null}</SurfaceCard>
        </div>
      )}
    </AppShell>
  );
}
