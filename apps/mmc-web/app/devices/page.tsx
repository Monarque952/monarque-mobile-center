'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Edit3, Eye, Plus, Smartphone, X } from 'lucide-react';
import { devicesApi } from '@/lib/api/client';
import { useApp } from '@/lib/state/app-provider';
import { ApiClientError, type DevicePayload, type DeviceRecord } from '@/lib/types/openapi-v1';
import { formatDateFr } from '@/lib/design-tokens';
import { AppShell } from '@/components/shell/app-shell';
import {
  Button,
  ConfirmModal,
  FieldLabel,
  StatusLabel,
  SurfaceCard,
  TextArea,
  TextInput,
} from '@/components/ui/primitives';
import {
  ApiErrorView,
  EmptyStateView,
  InlineFeedback,
  LoadingGrid,
} from '@/components/ui/state-views';

const EMPTY_FORM: DevicePayload = {
  brand: '',
  model: '',
  storage: '128 Go',
  color: '',
  serialOrImei: '',
  purchaseYear: 2025,
  notes: '',
};

export default function DevicesPage() {
  const { scenarioTick, announce } = useApp();
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<'active' | 'archived' | 'all'>('active');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DeviceRecord | null>(null);
  const [detailDevice, setDetailDevice] = useState<DeviceRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<DeviceRecord | null>(null);
  const [form, setForm] = useState<DevicePayload>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await devicesApi.list();
      setDevices(list);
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

  const filtered = devices.filter((d) => {
    if (filter === 'active') return !d.archived;
    if (filter === 'archived') return d.archived;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (dev: DeviceRecord) => {
    setEditing(dev);
    setForm({
      brand: dev.brand,
      model: dev.model,
      storage: dev.storage,
      color: dev.color,
      serialOrImei: dev.serialOrImei,
      purchaseYear: dev.purchaseYear,
      notes: dev.notes ?? '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.brand.trim() || !form.model.trim()) {
      setFormError('La marque et le modèle sont obligatoires.');
      return;
    }
    setSubmitting(true);
    try {
      if (editing) {
        const updated = await devicesApi.update(editing.id, form);
        setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        announce({ tone: 'success', title: 'Appareil modifié' });
      } else {
        const created = await devicesApi.create(form);
        setDevices((prev) => [created, ...prev]);
        announce({ tone: 'success', title: 'Appareil ajouté à votre inventaire' });
      }
      setFormOpen(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.fieldErrors?.length) {
        setFormError(err.fieldErrors[0].message);
      } else {
        setFormError(err instanceof Error ? err.message : 'Erreur serveur.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const confirmArchiveToggle = async () => {
    if (!archiveTarget) return;
    setSubmitting(true);
    try {
      const next = !archiveTarget.archived;
      const updated = await devicesApi.setArchived(archiveTarget.id, next);
      setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      announce({
        tone: 'success',
        title: next ? 'Appareil archivé (non destructif)' : 'Appareil restauré',
      });
      setArchiveTarget(null);
    } catch (err) {
      announce({
        tone: 'error',
        title: 'Action impossible',
        description: err instanceof Error ? err.message : 'Erreur serveur.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="client"
      title="Mes appareils"
      subtitle="Gérez vos smartphones enregistrés. L’archivage est non destructif afin de préserver l’historique de vos dossiers."
      action={
        <Button variant="primary" onClick={openCreate} iconLeft={<Plus className="w-4 h-4" />}>
          Ajouter un appareil
        </Button>
      }
    >
      {loading ? (
        <LoadingGrid rows={3} />
      ) : error ? (
        <ApiErrorView error={error} onRetry={load} />
      ) : devices.length === 0 ? (
        <EmptyStateView
          title="Aucun appareil enregistré"
          description="Ajoutez un smartphone avec son numéro IMEI à 15 chiffres pour accélérer vos futures demandes d’intervention."
          actionLabel="Ajouter mon premier appareil"
          onAction={openCreate}
          icon={<Smartphone className="w-6 h-6" />}
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F7ECFF] rounded-xl w-fit">
            {[
              { id: 'active', label: `Actifs (${devices.filter((d) => !d.archived).length})` },
              { id: 'archived', label: `Archivés (${devices.filter((d) => d.archived).length})` },
              { id: 'all', label: `Tous (${devices.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as 'active' | 'archived' | 'all')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  filter === tab.id
                    ? 'bg-white text-[#25005B] shadow-sm font-semibold'
                    : 'text-[#5C5170] hover:text-[#25005B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyStateView
              title="Aucun appareil dans ce filtre"
              description="Changez d’onglet pour consulter vos appareils actifs ou archivés."
              onAction={() => setFilter('all')}
              actionLabel="Afficher tous les appareils"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((dev) => (
                <SurfaceCard key={dev.id} className="flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#7A6E8F]">{dev.brand}</span>
                      <StatusLabel
                        label={dev.archived ? 'Archivé' : 'Actif'}
                        tone={dev.archived ? 'neutral' : 'cyan'}
                      />
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-[#25005B]">{dev.model}</h3>
                    <p className="text-xs text-[#5C5170] mt-1">
                      {dev.storage} · {dev.color} · {dev.purchaseYear}
                    </p>
                    <p className="mt-3 text-xs font-mono tabular-nums text-[#4B405E]">
                      IMEI : {dev.serialOrImei}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#F2EAF8]">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDetailDevice(dev)}
                      iconLeft={<Eye className="w-3.5 h-3.5" />}
                    >
                      Détails
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(dev)}
                      iconLeft={<Edit3 className="w-3.5 h-3.5" />}
                    >
                      Modifier
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setArchiveTarget(dev)}
                      iconLeft={
                        dev.archived ? (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )
                      }
                    >
                      {dev.archived ? 'Restaurer' : 'Archiver'}
                    </Button>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {formOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0920]/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Modifier un appareil' : 'Ajouter un appareil'}
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white border border-[#E8DEF2] p-6 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#25005B]">
                {editing ? 'Modifier l’appareil' : 'Nouvel appareil'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Fermer"
                className="min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center hover:bg-[#F7ECFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError ? (
              <div className="mb-4">
                <InlineFeedback tone="error" title="Validation requise" message={formError} />
              </div>
            ) : null}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel htmlFor="dev-brand" required>
                    Marque
                  </FieldLabel>
                  <TextInput
                    id="dev-brand"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Apple, Samsung, Google..."
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="dev-model" required>
                    Modèle
                  </FieldLabel>
                  <TextInput
                    id="dev-model"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="iPhone 15 Pro"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="dev-storage">Stockage</FieldLabel>
                  <TextInput
                    id="dev-storage"
                    value={form.storage}
                    onChange={(e) => setForm({ ...form, storage: e.target.value })}
                    placeholder="256 Go"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="dev-color">Couleur</FieldLabel>
                  <TextInput
                    id="dev-color"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Titane naturel"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="dev-imei" required>
                    IMEI (15 chiffres)
                  </FieldLabel>
                  <TextInput
                    id="dev-imei"
                    value={form.serialOrImei}
                    onChange={(e) => setForm({ ...form, serialOrImei: e.target.value })}
                    placeholder="358492019482716"
                    className="font-mono"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="dev-year">Année d’achat</FieldLabel>
                  <TextInput
                    id="dev-year"
                    type="number"
                    min={2016}
                    max={2027}
                    value={form.purchaseYear}
                    onChange={(e) =>
                      setForm({ ...form, purchaseYear: Number(e.target.value) || 2025 })
                    }
                  />
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="dev-notes">Remarques (facultatif)</FieldLabel>
                <TextArea
                  id="dev-notes"
                  value={form.notes ?? ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Accessoires remis, état cosmétique initial..."
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <Button variant="outline" onClick={() => setFormOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" variant="primary" loading={submitting}>
                  {editing ? 'Enregistrer' : 'Ajouter'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Detail Modal */}
      {detailDevice ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0D0920]/45 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Détails de l’appareil"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-[#E8DEF2] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#7A6E8F]">{detailDevice.brand}</p>
                <h2 className="text-xl font-bold text-[#25005B]">{detailDevice.model}</h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailDevice(null)}
                aria-label="Fermer"
                className="min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center hover:bg-[#F7ECFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <dl className="divide-y divide-[#F2EAF8] text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#5C5170]">IMEI / Série</dt>
                <dd className="font-mono tabular-nums text-[#0D0920]">{detailDevice.serialOrImei}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#5C5170]">Stockage</dt>
                <dd className="text-[#0D0920]">{detailDevice.storage}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#5C5170]">Couleur</dt>
                <dd className="text-[#0D0920]">{detailDevice.color}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#5C5170]">Ajouté le</dt>
                <dd className="tabular-nums text-[#0D0920]">{formatDateFr(detailDevice.createdAt)}</dd>
              </div>
            </dl>
            {detailDevice.notes ? (
              <p className="text-xs text-[#5C5170] bg-[#FBF8FE] border border-[#E8DEF2] rounded-xl p-3">
                {detailDevice.notes}
              </p>
            ) : null}
            <Button variant="secondary" className="w-full" onClick={() => setDetailDevice(null)}>
              Fermer
            </Button>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(archiveTarget)}
        title={archiveTarget?.archived ? 'Restaurer l’appareil' : 'Archiver l’appareil'}
        description={
          archiveTarget?.archived
            ? 'Cet appareil redeviendra sélectionnable pour vos nouvelles demandes d’intervention.'
            : 'L’archivage est non destructif : les dossiers passés restent liés et consultables.'
        }
        confirmLabel={archiveTarget?.archived ? 'Restaurer' : 'Archiver'}
        variant="primary"
        loading={submitting}
        onClose={() => setArchiveTarget(null)}
        onConfirm={confirmArchiveToggle}
      />
    </AppShell>
  );
}
