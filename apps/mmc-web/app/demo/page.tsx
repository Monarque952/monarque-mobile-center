'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { useApp } from '@/lib/state/app-provider';
import { DEMO_SCENARIOS, ROLE_LABELS } from '@/lib/labels';
import { getApiModeLabel } from '@/lib/api/config';
import { OPENAPI_V1_ENDPOINTS, type UserRole } from '@/lib/types/openapi-v1';
import { AppShell } from '@/components/shell/app-shell';
import { Button, StatusLabel, SurfaceCard } from '@/components/ui/primitives';

const ROLES: UserRole[] = ['client', 'technician', 'support', 'admin'];

export default function DemoControlCenterPage() {
  const { scenario, setScenario, role, setRole, resetDemo } = useApp();
  const apiInfo = getApiModeLabel();

  return (
    <AppShell
      mode="client"
      title="Centre de démonstration (/demo)"
      subtitle="Parcourez tous les états UI obligatoires (401, 403, 404, 409, 422, 5xx, vide, chargement, connexion lente, compte suspendu/clôturé) sans backend."
      action={
        <Button
          variant="outline"
          onClick={resetDemo}
          iconLeft={<RotateCcw className="w-4 h-4" />}
        >
          Réinitialiser les mocks
        </Button>
      }
    >
      <div className="space-y-8">
        <SurfaceCard tinted className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#6D00D9]">Source de données actuelle</p>
            <h2 className="mt-1 text-lg font-bold text-[#25005B]">{apiInfo.label}</h2>
            <p className="text-xs text-[#5C5170] mt-1">
              Devis : USD ou CDF explicitement saisis, sans conversion automatique · Aucun secret dans le navigateur
            </p>
          </div>
          <StatusLabel
            label={apiInfo.mode === 'mock' ? 'Mocks actifs' : 'API configurée'}
            tone={apiInfo.mode === 'mock' ? 'brand' : 'cyan'}
          />
        </SurfaceCard>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#25005B]">1. Rôle de session simulé</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ROLES.map((r) => {
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#25005B] text-white border-[#25005B] shadow-md'
                      : 'bg-white text-[#0D0920] border-[#E8DEF2] hover:bg-[#F7ECFF]'
                  }`}
                >
                  <p className="text-sm font-bold">{ROLE_LABELS[r]}</p>
                  <p className={`text-xs mt-1 ${active ? 'text-white/80' : 'text-[#5C5170]'}`}>
                    {r === 'technician'
                      ? 'Messagerie support refusée (403)'
                      : r === 'client'
                        ? 'Accès portail client complet'
                        : 'Accès console interne'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#25005B]">2. Scénario de réponse API /v1</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DEMO_SCENARIOS.map((item) => {
              const active = scenario === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenario(item.id)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#F7ECFF] border-[#6D00D9] text-[#25005B]'
                      : 'bg-white border-[#E8DEF2] text-[#0D0920] hover:bg-[#FBF8FE]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{item.label}</span>
                    {active ? (
                      <span className="text-xs font-semibold text-[#6D00D9]">Actif</span>
                    ) : null}
                  </div>
                  <p className="text-xs text-[#5C5170] mt-1 leading-relaxed">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#25005B]">3. Accès direct aux parcours</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SurfaceCard className="space-y-3">
              <h3 className="text-sm font-bold text-[#25005B]">Portail client</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  { href: '/', label: 'Dashboard' },
                  { href: '/login', label: 'Connexion' },
                  { href: '/profile', label: 'Profil' },
                  { href: '/devices', label: 'Appareils' },
                  { href: '/interventions', label: 'Dossiers' },
                  { href: '/interventions/new', label: 'Nouvelle intervention' },
                  { href: '/demo', label: 'Détail MQ-2026-0204 (mode démo)' },
                  { href: '/quotes', label: 'Devis USD' },
                  { href: '/messages', label: 'Messagerie' },
                  { href: '/notifications', label: 'Notifications' },
                  { href: '/warranty', label: 'Garantie / SAV' },
                ].map((lnk) => (
                  <Link
                    key={lnk.href}
                    href={lnk.href}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8DEF2] text-xs font-medium text-[#25005B] hover:bg-[#F7ECFF]"
                  >
                    <span>{lnk.label}</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </SurfaceCard>

            <SurfaceCard className="space-y-3">
              <h3 className="text-sm font-bold text-[#25005B]">Console interne</h3>
              <div className="flex flex-wrap gap-2">
                {[
                  { href: '/admin', label: 'Vue opérationnelle' },
                  { href: '/admin/clients', label: 'Clients' },
                  { href: '/admin/dossiers', label: 'Dossiers & assignation' },
                  { href: '/admin/diagnostics', label: 'Diagnostics' },
                  { href: '/admin/quotes', label: 'Devis versionnés' },
                  { href: '/admin/messages', label: 'Support (test RBAC)' },
                  { href: '/admin/attachments', label: 'Scan pièces jointes' },
                  { href: '/admin/warranty', label: 'Garanties / SAV' },
                  { href: '/admin/notifications', label: 'Outbox' },
                ].map((lnk) => (
                  <Link
                    key={lnk.href}
                    href={lnk.href}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8DEF2] text-xs font-medium text-[#25005B] hover:bg-[#F7ECFF]"
                  >
                    <span>{lnk.label}</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </SurfaceCard>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[#25005B]">
            Contrat d’endpoints REST /v1 préparé
          </h2>
          <SurfaceCard className="p-0 overflow-x-auto">
            <table className="w-full text-xs font-mono border-collapse min-w-[540px]">
              <tbody>
                {[
                  ['Session', OPENAPI_V1_ENDPOINTS.authSession],
                  ['Profil courant', OPENAPI_V1_ENDPOINTS.profile],
                  ['Appareils', OPENAPI_V1_ENDPOINTS.devices],
                  ['Dossiers', OPENAPI_V1_ENDPOINTS.serviceCases],
                  ['Devis du dossier', OPENAPI_V1_ENDPOINTS.serviceCaseQuotes('case-id')],
                  ['Messagerie privée', OPENAPI_V1_ENDPOINTS.messagesThread],
                  ['Notifications', OPENAPI_V1_ENDPOINTS.notifications],
                  ['Garantie / SAV', OPENAPI_V1_ENDPOINTS.warranties],
                  ['Console — Comptes', OPENAPI_V1_ENDPOINTS.staffAccounts],
                  ['Console — Outbox', OPENAPI_V1_ENDPOINTS.staffOutbox],
                ].map(([label, path]) => (
                  <tr key={path} className="border-b last:border-b-0 border-[#F2EAF8]">
                    <td className="py-2.5 px-4 font-sans font-medium text-[#0D0920]">{label}</td>
                    <td className="py-2.5 px-4 text-[#6D00D9]">{path}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SurfaceCard>
        </section>
      </div>
    </AppShell>
  );
}
