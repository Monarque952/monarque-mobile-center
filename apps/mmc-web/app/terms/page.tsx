'use client';

import { AppShell } from '@/components/shell/app-shell';
import { SurfaceCard } from '@/components/ui/primitives';

export default function TermsPage() {
  return <AppShell mode="client" title="Conditions d’utilisation" subtitle="Cadre d’utilisation de l’espace MonarQue Mobile Center.">
    <div className="max-w-3xl space-y-4">
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Utilisation de l’espace</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Vous devez utiliser un compte qui vous appartient et fournir des informations exactes pour permettre à l’équipe de traiter votre demande. Les opérations sensibles restent soumises aux contrôles serveur et aux procédures MMC.</p></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Services et devis</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Une demande, un diagnostic ou un devis ne constitue pas une confirmation d’encaissement. Les montants, la devise et les décisions sont ceux retournés par l’API et affichés explicitement.</p></SurfaceCard>
      <SurfaceCard><h2 className="text-base font-bold text-[#25005B]">Validation avant ouverture publique</h2><p className="mt-2 text-sm leading-relaxed text-[#5C5170]">Ce contenu est une base produit et ne remplace pas la validation juridique et commerciale requise avant la mise à disposition publique.</p></SurfaceCard>
    </div>
  </AppShell>;
}
