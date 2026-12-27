'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { quotesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { QuoteRevision } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { QuoteCard } from '@/components/features/quote-card';

export default function QuotesPage() {
  const { scenarioTick } = useApp();
  const [quotes, setQuotes] = useState<QuoteRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<'ALL' | 'PROPOSED' | 'DECIDED'>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await quotesApi.list();
      setQuotes(list);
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

  const handleDecide = async (
    quoteId: string,
    decision: 'ACCEPT' | 'DECLINE',
    expectedRevision: number,
    note?: string
  ) => {
    await quotesApi.decide(quoteId, decision, expectedRevision, note);
    await load();
  };

  const filtered = quotes.filter((q) => {
    if (filter === 'PROPOSED') return q.status === 'PROPOSED';
    if (filter === 'DECIDED') return q.status !== 'PROPOSED';
    return true;
  });

  return (
    <AppShell
      mode="client"
      title="Mes devis en USD"
      subtitle="Consultez toutes les révisions publiées, les détails de main d’œuvre et pièces, les dates d’expiration et vos décisions."
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : quotes.length === 0 ? (
        <EmptyStateView
          title="Aucun devis disponible"
          description="Les devis en USD apparaissent ici dès que l’atelier a finalisé le diagnostic de votre appareil."
          actionLabel="Voir mes dossiers"
          actionHref="/interventions"
          icon={<FileText className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center gap-1 p-1 bg-[#F7ECFF] rounded-xl w-fit">
            {[
              { id: 'ALL', label: `Toutes les révisions (${quotes.length})` },
              {
                id: 'PROPOSED',
                label: `À décider (${quotes.filter((q) => q.status === 'PROPOSED').length})`,
              },
              {
                id: 'DECIDED',
                label: `Historique (${quotes.filter((q) => q.status !== 'PROPOSED').length})`,
              },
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

          <div className="space-y-5">
            {filtered.map((quote) => (
              <QuoteCard
                key={quote.id}
                quote={quote}
                onDecide={handleDecide}
                onReload={load}
              />
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
