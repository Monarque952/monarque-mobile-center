'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '@/lib/state/app-provider';
import { DEMO_SCENARIOS, ROLE_LABELS } from '@/lib/labels';
import { getApiModeLabel } from '@/lib/api/config';
import type { UserRole } from '@/lib/types/openapi-v1';
import { Button } from '@/components/ui/primitives';

const ROLES: UserRole[] = ['client', 'technician', 'support', 'admin'];

export function DemoDrawer() {
  const {
    demoDrawerOpen,
    setDemoDrawerOpen,
    scenario,
    setScenario,
    role,
    setRole,
    resetDemo,
  } = useApp();

  const apiInfo = getApiModeLabel();

  return (
    <>
      {/* Discreet trigger button — minimal footprint, clear label */}
      <button
        type="button"
        onClick={() => setDemoDrawerOpen(true)}
        aria-label="Ouvrir le simulateur d’états de démonstration"
        className="fixed bottom-20 lg:bottom-5 left-4 z-40 inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-full bg-white border border-[#D4C2E8] text-xs font-semibold text-[#25005B] shadow-md hover:bg-[#F7ECFF] transition-colors cursor-pointer"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-[#6D00D9]" aria-hidden="true" />
        <span className="whitespace-nowrap">
          Démo{scenario !== 'nominal' ? ` · ${scenario}` : ''}
        </span>
      </button>

      <AnimatePresence>
        {demoDrawerOpen ? (
          <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Tiroir de démonstration">
            <motion.button
              type="button"
              aria-label="Fermer le tiroir"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDemoDrawerOpen(false)}
              className="fixed inset-0 bg-[#0D0920]/35 backdrop-blur-[1px] cursor-pointer"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-sm bg-white h-full border-l border-[#E8DEF2] flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#E8DEF2]">
                <div>
                  <h2 className="text-base font-bold text-[#25005B]">Simulateur d’états API</h2>
                  <p className="text-xs text-[#5C5170] mt-0.5">{apiInfo.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDemoDrawerOpen(false)}
                  aria-label="Fermer le simulateur"
                  className="min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center text-[#5C5170] hover:bg-[#F7ECFF] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                <section>
                  <h3 className="text-xs font-semibold text-[#5C5170] mb-2.5">
                    Rôle de session simulé
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          role === r
                            ? 'bg-[#25005B] text-white border-[#25005B]'
                            : 'bg-white text-[#4B405E] border-[#E8DEF2] hover:bg-[#F7ECFF]'
                        }`}
                      >
                        {ROLE_LABELS[r]}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#7A6E8F] mt-2 leading-relaxed">
                    En rôle Technicien, la messagerie support renvoie 403 car l’API refuse la permission.
                  </p>
                </section>

                <section>
                  <h3 className="text-xs font-semibold text-[#5C5170] mb-2.5">
                    Scénario de réponse /v1
                  </h3>
                  <div className="space-y-1.5">
                    {DEMO_SCENARIOS.map((item) => {
                      const active = scenario === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setScenario(item.id)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F7ECFF] border-[#6D00D9] text-[#25005B]'
                              : 'bg-white border-[#E8DEF2] text-[#0D0920] hover:bg-[#FBF8FE]'
                          }`}
                        >
                          <span className="block text-xs font-semibold">{item.label}</span>
                          <span className="block text-[11px] text-[#5C5170] mt-0.5">
                            {item.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              <div className="p-5 border-t border-[#E8DEF2] bg-[#FBF8FE] space-y-2.5">
                <Link
                  href="/demo"
                  onClick={() => setDemoDrawerOpen(false)}
                  className="w-full"
                >
                  <Button
                    variant="secondary"
                    className="w-full"
                    iconRight={<ArrowRight className="w-4 h-4" />}
                  >
                    Ouvrir la page /demo
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={resetDemo}
                  iconLeft={<RotateCcw className="w-4 h-4" />}
                >
                  Réinitialiser les mocks
                </Button>
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
