'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LegacyNewInterventionRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/services'); }, [router]);
  return <main className="min-h-screen bg-white flex items-center justify-center text-sm text-[#5C5170]">Ouverture du parcours de demande…</main>;
}
