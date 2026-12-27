'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { quotesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { QuoteRevision } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { QuoteCard } from '@/components/features/quote-card';

export default function AdminQuotesPage() {
  const { scenarioTick } = useApp();
  const [quotes, setQuotes] = useState<QuoteRevision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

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

  return (
    <AppShell
      mode="admin"
      title="Devis versionnés (USD)"
      subtitle="Historique complet des révisions transmises aux clients. Tarification strictement exprimée en USD."
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} backHref="/admin" />
      ) : quotes.length === 0 ? (
        <EmptyStateView
          title="Aucun devis émis"
          description="Aucun devis versionné n’est présent dans le système."
          icon={<FileText className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-5">
          {quotes.map((q) => (
            <QuoteCard key={q.id} quote={q} onReload={load} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
