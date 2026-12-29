'use client';

import Link from 'next/link';
import { AppShell } from '@/components/shell/app-shell';
import { SurfaceCard } from '@/components/ui/primitives';

export default function HelpPage() {
  return <AppShell mode="client" title="Centre d’aide" subtitle="Les réponses essentielles pour utiliser votre espace MMC.">
    <div className="max-w-3xl space-y-4">
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Besoin d’un service ?</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Commencez par une demande de service. L’équipe MMC vous accompagne ensuite dans la qualification, le rendez-vous, l’intervention et la restitution.</p><Link className="mt-3 inline-block text-sm font-semibold text-[#6D00D9] underline" href="/services">Demander un service</Link></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Compte ou session</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Depuis Mon profil, vous pouvez corriger vos coordonnées, régler vos notifications, consulter les sessions actives et révoquer une session. Si une session expire, reconnectez-vous : les données déjà enregistrées restent côté serveur.</p></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Nous contacter</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Pour une question suivie, utilisez la messagerie privée ou demandez un rappel depuis votre espace.</p><Link className="mt-3 inline-block text-sm font-semibold text-[#6D00D9] underline" href="/callback">Demander un rappel</Link></SurfaceCard>
    </div>
  </AppShell>;
}
