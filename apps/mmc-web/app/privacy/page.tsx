'use client';

import { AppShell } from '@/components/shell/app-shell';
import { SurfaceCard } from '@/components/ui/primitives';

export default function PrivacyPage() {
  return <AppShell mode="client" title="Confidentialité" subtitle="Principes de protection appliqués dans votre espace MMC.">
    <div className="max-w-3xl space-y-4">
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Données traitées</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">MMC traite les informations nécessaires à votre compte, à vos appareils, à vos demandes de service, à leur suivi et à la relation avec l’équipe. Les décisions d’accès et les transitions sont contrôlées par l’API.</p></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Accès et conservation</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Les données d’un client ne sont pas exposées à un autre client. La clôture désactive l’accès et conserve uniquement les historiques nécessaires à la traçabilité. Les cookies de session sont HttpOnly ; aucun mot de passe ou token n’est enregistré par cette interface.</p></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Validation avant ouverture publique</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Cette page constitue la restitution UX de la politique technique. La politique juridique et les durées de conservation doivent être validées avant l’ouverture publique.</p></SurfaceCard>
    </div>
  </AppShell>;
}
