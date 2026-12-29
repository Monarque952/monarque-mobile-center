'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { dossiersApi, quotesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import type { DossierRecord, QuoteRevision } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, FieldLabel, SelectInput, SurfaceCard, TextArea, TextInput } from '@/components/ui/primitives';
import { ApiErrorView, EmptyStateView, LoadingGrid } from '@/components/ui/state-views';
import { QuoteCard } from '@/components/features/quote-card';

type LineDraft = { label: string; amountMinor: string };

export default function AdminQuotesPage() {
  const { scenarioTick, announce } = useApp();
  const [quotes, setQuotes] = useState<QuoteRevision[]>([]);
  const [dossiers, setDossiers] = useState<DossierRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [selectedDossierId, setSelectedDossierId] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'CDF'>('USD');
  const [travelFeeMinor, setTravelFeeMinor] = useState('0');
  const [terms, setTerms] = useState('Devis valable pendant la période indiquée. Toute modification fera l’objet d’une nouvelle révision.');
  const [expiresAt, setExpiresAt] = useState('');
  const [lineItems, setLineItems] = useState<LineDraft[]>([{ label: '', amountMinor: '' }]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, dossierList] = await Promise.all([quotesApi.list(), dossiersApi.list('admin')]);
      setQuotes(list);
      setDossiers(dossierList);
      if (!selectedDossierId && dossierList.length > 0) setSelectedDossierId(dossierList[0].id);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedDossierId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, scenarioTick]);

  const totalMinor = useMemo(() => lineItems.reduce((sum, item) => sum + (Number(item.amountMinor) || 0), Number(travelFeeMinor) || 0), [lineItems, travelFeeMinor]);
  const validLineItems = lineItems.length > 0 && lineItems.every((item) => item.label.trim() && /^\d+$/.test(item.amountMinor));
  const canSubmit = Boolean(selectedDossierId && terms.trim() && validLineItems && /^\d+$/.test(travelFeeMinor) && Number.isSafeInteger(totalMinor) && totalMinor >= 0);

  const updateLine = (index: number, field: keyof LineDraft, value: string) => {
    setLineItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  };

  const publish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      await quotesApi.create(selectedDossierId, {
        currency,
        totalMinor: String(totalMinor),
        travelFeeMinor: /^\d+$/.test(travelFeeMinor) ? travelFeeMinor : '0',
        lineItems: lineItems.map((item) => ({ label: item.label.trim(), amountMinor: item.amountMinor })),
        terms: terms.trim(),
        ...(expiresAt ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
      });
      announce({ tone: 'success', title: 'Devis publié', description: 'Une nouvelle révision a été créée et l’ancienne version active a été remplacée.' });
      setLineItems([{ label: '', amountMinor: '' }]);
      setTravelFeeMinor('0');
      await load();
    } catch (err) {
      announce({ tone: 'error', title: 'Publication impossible', description: err instanceof Error ? err.message : 'Erreur serveur.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell mode="admin" title="Devis versionnés" subtitle="Publiez des offres explicites en USD ou CDF, avec lignes, déplacement, conditions et expiration.">
      {loading ? <LoadingGrid rows={4} /> : error ? <ApiErrorView error={error} onRetry={load} backHref="/admin" /> : (
        <div className="space-y-6">
          <SurfaceCard>
            <div className="flex items-start gap-3 mb-5"><FileText className="w-5 h-5 text-[#6D00D9]" aria-hidden="true" /><div><h2 className="font-bold text-[#25005B]">Émettre une nouvelle révision</h2><p className="text-xs text-[#7A6E8F] mt-1">Le serveur vérifie le diagnostic courant, les montants et l’état du dossier.</p></div></div>
            <form onSubmit={publish} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2"><div><FieldLabel htmlFor="quote-case" required>Dossier</FieldLabel><SelectInput id="quote-case" value={selectedDossierId} onChange={(event) => setSelectedDossierId(event.target.value)}><option value="">Choisir un dossier</option>{dossiers.map((dossier) => <option key={dossier.id} value={dossier.id}>{dossier.reference} · {dossier.deviceLabel}</option>)}</SelectInput></div><div><FieldLabel htmlFor="quote-currency" required>Devise de règlement</FieldLabel><SelectInput id="quote-currency" value={currency} onChange={(event) => setCurrency(event.target.value as 'USD' | 'CDF')}><option value="USD">USD</option><option value="CDF">CDF</option></SelectInput></div></div>
              <div className="space-y-3"><div className="flex items-center justify-between gap-3"><FieldLabel htmlFor="quote-line-0" required>Lignes du devis</FieldLabel><Button type="button" size="sm" variant="outline" onClick={() => setLineItems((current) => [...current, { label: '', amountMinor: '' }])} iconLeft={<Plus className="w-3.5 h-3.5" />}>Ajouter une ligne</Button></div>{lineItems.map((item, index) => <div key={index} className="grid grid-cols-[1fr_150px_auto] gap-2 items-end"><div><TextInput id={`quote-line-${index}`} aria-label={`Désignation ligne ${index + 1}`} placeholder="Diagnostic, pièce, main d’œuvre..." value={item.label} onChange={(event) => updateLine(index, 'label', event.target.value)} /></div><div><TextInput aria-label={`Montant en unités mineures ligne ${index + 1}`} inputMode="numeric" placeholder="Montant mineur" value={item.amountMinor} onChange={(event) => updateLine(index, 'amountMinor', event.target.value.replace(/[^0-9]/g, ''))} /></div><Button type="button" size="sm" variant="ghost" disabled={lineItems.length === 1} aria-label={`Supprimer la ligne ${index + 1}`} onClick={() => setLineItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="w-4 h-4" /></Button></div>)}</div>
              <div className="grid gap-4 md:grid-cols-2"><div><FieldLabel htmlFor="quote-travel">Frais de déplacement (unités mineures)</FieldLabel><TextInput id="quote-travel" inputMode="numeric" value={travelFeeMinor} onChange={(event) => setTravelFeeMinor(event.target.value.replace(/[^0-9]/g, ''))} /></div><div><FieldLabel htmlFor="quote-expiry">Expiration (facultative)</FieldLabel><TextInput id="quote-expiry" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></div></div>
              <div><FieldLabel htmlFor="quote-terms" required>Conditions</FieldLabel><TextArea id="quote-terms" value={terms} onChange={(event) => setTerms(event.target.value)} /></div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FBF8FE] border border-[#E8DEF2] p-4"><p className="text-sm text-[#5C5170]">Total calculé côté interface pour contrôle visuel : <span className="font-bold text-[#25005B]">{totalMinor} unités mineures</span>. Le serveur reste l’autorité.</p><Button type="submit" loading={saving} disabled={!canSubmit} iconLeft={<Plus className="w-4 h-4" />}>Publier la révision</Button></div>
            </form>
          </SurfaceCard>
          {quotes.length === 0 ? <EmptyStateView title="Aucun devis émis" description="Les devis versionnés apparaîtront ici après publication." icon={<FileText className="w-6 h-6" />} /> : <div className="space-y-5">{quotes.map((quote) => <QuoteCard key={quote.id} quote={quote} onReload={load} />)}</div>}
        </div>
      )}
    </AppShell>
  );
}
