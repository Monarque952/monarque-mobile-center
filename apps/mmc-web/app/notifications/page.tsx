'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { notificationsApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { NotificationItem } from '@/lib/types/openapi-v1';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import { Button, SurfaceCard } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';

const CATEGORY_LABELS: Record<NotificationItem['category'], string> = {
  DOSSIER: 'Dossier',
  QUOTE: 'Devis USD',
  MESSAGE: 'Messagerie',
  WARRANTY: 'Garantie / SAV',
  ACCOUNT: 'Compte',
};

export default function NotificationsPage() {
  const { scenarioTick, setUnreadNotifications, announce } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [busy, setBusy] = useState(false);

  const syncUnread = useCallback(
    (list: NotificationItem[]) => {
      setUnreadNotifications(list.filter((n) => !n.read).length);
    },
    [setUnreadNotifications]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await notificationsApi.list();
      setItems(list);
      syncUnread(list);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [syncUnread]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const markRead = async (id: string) => {
    setBusy(true);
    try {
      const updated = await notificationsApi.markRead(id);
      setItems(updated);
      syncUnread(updated);
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Impossible de marquer comme lue',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    try {
      const updated = await notificationsApi.markAllRead();
      setItems(updated);
      syncUnread(updated);
      announce({ tone: 'success', title: 'Toutes les notifications sont marquées lues' });
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Action impossible',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setBusy(false);
    }
  };

  const unreadCount = items.filter((n) => !n.read).length;
  const filtered = items.filter((n) => {
    if (filter === 'UNREAD') return !n.read;
    if (filter === 'READ') return n.read;
    return true;
  });

  return (
    <AppShell
      mode="client"
      title="Notifications"
      subtitle="Alertes sur l’avancement de vos dossiers, vos devis en USD et vos messages privés."
      action={
        unreadCount > 0 ? (
          <Button
            variant="outline"
            loading={busy}
            onClick={markAllRead}
            iconLeft={<CheckCheck className="w-4 h-4" />}
          >
            Tout marquer comme lu
          </Button>
        ) : null
      }
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyStateView
          title="Aucune notification"
          description="Vous êtes à jour. Les prochaines alertes atelier et devis apparaîtront ici."
          icon={<Bell className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-1 p-1 bg-[#F7ECFF] rounded-xl w-fit">
            {[
              { id: 'ALL', label: `Toutes (${items.length})` },
              { id: 'UNREAD', label: `Non lues (${unreadCount})` },
              { id: 'READ', label: `Lues (${items.length - unreadCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#25005B] shadow-sm font-semibold'
                    : 'text-[#5C5170]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <SurfaceCard className="p-0 overflow-hidden">
            {filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C5170]">
                Aucune notification dans cet onglet.
              </p>
            ) : (
              filtered.map((notif, idx) => (
                <div
                  key={notif.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    !notif.read ? 'bg-[#FBF6FF]' : 'bg-white'
                  } ${idx < filtered.length - 1 ? 'border-b border-[#F2EAF8]' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#7A6E8F]">
                      <span className="font-semibold text-[#6D00D9]">
                        {CATEGORY_LABELS[notif.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateFr(notif.createdAt, true)}</span>
                      {!notif.read ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#25005B]">Non lue</span>
                        </>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-sm sm:text-base font-semibold text-[#0D0920]">
                      {notif.title}
                    </h3>
                    <p className="mt-1 text-sm text-[#5C5170] leading-relaxed">{notif.body}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {notif.href ? (
                      <Link href={notif.href}>
                        <Button variant="outline" size="sm">
                          Ouvrir
                        </Button>
                      </Link>
                    ) : null}
                    {!notif.read ? (
                      <Button variant="ghost" size="sm" onClick={() => markRead(notif.id)}>
                        Marquer lue
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </SurfaceCard>
        </div>
      )}
    </AppShell>
  );
}
