'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  FileText,
  FolderKanban,
  Home,
  LayoutDashboard,
  LogIn,
  Menu,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Smartphone,
  SlidersHorizontal,
  Stethoscope,
  User,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/lib/state/app-provider';
import { ROLE_LABELS } from '@/lib/labels';
import { AvatarMonogram, BrandLogo, Button, ToastLiveRegion } from '@/components/ui/primitives';
import { DemoDrawer } from './demo-drawer';

interface NavEntry {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
  badge?: number;
}

export function AppShell({
  mode = 'client',
  title,
  subtitle,
  action,
  children,
}: {
  mode?: 'client' | 'admin';
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, unreadNotifications, toasts, dismissToast, liveApi, authLoading } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const canAccessInternal = !liveApi || user.permissions?.includes('profile:read:any') === true;
  const canAccessClient = !liveApi || role === 'client' || pathname === '/profile';

  useEffect(() => {
    if (liveApi && mode === 'admin' && !authLoading && !canAccessInternal) {
      router.replace('/login');
    }
    if (liveApi && mode === 'client' && !authLoading && !canAccessClient) {
      router.replace('/admin');
    }
  }, [authLoading, canAccessClient, canAccessInternal, liveApi, mode, router]);

  if (liveApi && mode === 'admin' && !authLoading && !canAccessInternal) {
    return null;
  }
  if (liveApi && mode === 'client' && !authLoading && !canAccessClient) {
    return null;
  }

  const clientNav: NavEntry[] = [
    { href: '/', label: 'Tableau de bord', mobileLabel: 'Accueil', icon: Home, matchExact: true },
    { href: '/interventions', label: 'Mes dossiers', mobileLabel: 'Dossiers', icon: FolderKanban },
    { href: '/devices', label: 'Mes appareils', mobileLabel: 'Appareils', icon: Smartphone },
    { href: '/quotes', label: 'Devis USD', mobileLabel: 'Devis', icon: FileText },
    { href: '/messages', label: 'Messagerie', mobileLabel: 'Messages', icon: MessageSquare },
    {
      href: '/notifications',
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    { href: '/warranty', label: 'Garantie & SAV', icon: ShieldCheck },
    { href: '/profile', label: 'Mon profil', icon: User },
  ];

  const adminNav: NavEntry[] = [
    { href: '/admin', label: 'Vue opérationnelle', mobileLabel: 'Aperçu', icon: LayoutDashboard, matchExact: true },
    { href: '/admin/operations', label: 'Pilotage terrain', mobileLabel: 'Pilotage', icon: SlidersHorizontal },
    { href: '/admin/clients', label: 'Clients', mobileLabel: 'Clients', icon: Users },
    { href: '/admin/dossiers', label: 'Dossiers atelier', mobileLabel: 'Dossiers', icon: FolderKanban },
    { href: '/admin/diagnostics', label: 'Diagnostics', icon: Stethoscope },
    { href: '/admin/quotes', label: 'Devis versionnés', mobileLabel: 'Devis', icon: FileText },
    { href: '/admin/messages', label: 'Support client', mobileLabel: 'Messages', icon: MessageSquare },
    { href: '/admin/attachments', label: 'Pièces jointes & scan', icon: Paperclip },
    { href: '/admin/warranty', label: 'Garanties / SAV', icon: ShieldCheck },
    { href: '/admin/notifications', label: 'Outbox notifications', icon: Send },
  ];

  const navItems = mode === 'admin' ? adminNav : clientNav;
  const mobileBottomItems =
    mode === 'admin'
      ? [adminNav[0], adminNav[2], adminNav[4], adminNav[5]]
      : [clientNav[0], clientNav[1], clientNav[3], clientNav[4]];

  const isActive = (entry: NavEntry) => {
    if (entry.matchExact) return pathname === entry.href;
    return pathname === entry.href || pathname.startsWith(`${entry.href}/`);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label={mode === 'admin' ? 'Navigation console interne' : 'Navigation portail client'}
        className="hidden lg:flex lg:w-[264px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 bg-[#FBF8FE] border-r border-[#E8DEF2] z-30"
      >
        <div className="h-[104px] px-5 flex items-center justify-center border-b border-[#E8DEF2]">
          <BrandLogo href={mode === 'admin' ? '/admin' : '/'} />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          <p className="px-3 mb-2 text-[11px] font-semibold text-[#7A6E8F]">
            {mode === 'admin' ? 'Console interne' : 'Espace client'}
          </p>
          {navItems.map((entry) => {
            const Icon = entry.icon;
            const active = isActive(entry);
            return (
              <Link
                key={entry.href}
                href={entry.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center justify-between gap-2.5 min-h-[42px] px-3 rounded-xl text-sm font-medium transition-colors whitespace-nowrap',
                  active
                    ? 'bg-[#F7ECFF] text-[#25005B] font-semibold'
                    : 'text-[#4B405E] hover:bg-white hover:text-[#25005B]'
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={cn('w-4 h-4 shrink-0', active ? 'text-[#6D00D9]' : 'text-[#7A6E8F]')}
                    aria-hidden="true"
                  />
                  <span className="truncate">{entry.label}</span>
                </span>
                {entry.badge ? (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#6D00D9]">
                    {entry.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}

          <div className="pt-5 mt-5 border-t border-[#E8DEF2] space-y-1">
            {mode === 'admin' || canAccessInternal ? (
              <Link
                href={mode === 'admin' ? '/' : '/admin'}
                className="flex items-center gap-2.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#5C5170] hover:bg-white hover:text-[#25005B] transition-colors whitespace-nowrap"
              >
                {mode === 'admin' ? (
                  <>
                    <Home className="w-4 h-4 text-[#7A6E8F]" aria-hidden="true" />
                    <span>Portail client</span>
                  </>
                ) : (
                  <>
                    <LayoutDashboard className="w-4 h-4 text-[#7A6E8F]" aria-hidden="true" />
                    <span>Console interne</span>
                  </>
                )}
              </Link>
            ) : null}
            {!liveApi ? (
              <Link
                href="/demo"
                className="flex items-center gap-2.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#5C5170] hover:bg-white hover:text-[#25005B] transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#7A6E8F]" aria-hidden="true" />
                <span>Centre /demo</span>
              </Link>
            ) : null}
            <Link
              href="/login"
              className="flex items-center gap-2.5 min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#5C5170] hover:bg-white hover:text-[#25005B] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 text-[#7A6E8F]" aria-hidden="true" />
              <span>Écran de connexion</span>
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-[#E8DEF2] bg-white/70">
          <Link href="/profile" className="flex items-center gap-3 min-w-0 group">
            <AvatarMonogram name={user.fullName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0D0920] truncate group-hover:text-[#25005B]">
                {user.fullName}
              </p>
              <p className="text-xs text-[#5C5170] truncate">
                {ROLE_LABELS[role]} · USD
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar (56px compact) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-[#E8DEF2] flex items-center justify-between gap-3">
        <BrandLogo href={mode === 'admin' ? '/admin' : '/'} compact />
        <div className="flex items-center gap-1 shrink-0">
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#25005B] hover:bg-[#F7ECFF]"
          >
            <Bell className="w-5 h-5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Ouvrir le menu de navigation"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#25005B] hover:bg-[#F7ECFF] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen ? (
        <div className="lg:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu principal">
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#0D0920]/40 cursor-pointer"
          />
          <div className="relative z-10 w-[82vw] max-w-xs bg-white h-full border-r border-[#E8DEF2] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#E8DEF2]">
              <BrandLogo href={mode === 'admin' ? '/admin' : '/'} compact />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#5C5170] hover:bg-[#F7ECFF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((entry) => {
                const Icon = entry.icon;
                const active = isActive(entry);
                return (
                  <Link
                    key={entry.href}
                    href={entry.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 min-h-[44px] px-3 rounded-xl text-sm font-medium',
                      active
                        ? 'bg-[#F7ECFF] text-[#25005B] font-semibold'
                        : 'text-[#4B405E] hover:bg-[#FBF8FE]'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{entry.label}</span>
                  </Link>
                );
              })}
              <div className="pt-4 mt-4 border-t border-[#E8DEF2] space-y-1">
                {mode === 'admin' || canAccessInternal ? (
                  <Link
                    href={mode === 'admin' ? '/' : '/admin'}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl text-sm text-[#5C5170]"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>{mode === 'admin' ? 'Basculer portail client' : 'Basculer console interne'}</span>
                  </Link>
                ) : null}
                {!liveApi ? (
                  <Link
                    href="/demo"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl text-sm text-[#5C5170]"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>Centre /demo</span>
                  </Link>
                ) : null}
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 min-h-[44px] px-3 rounded-xl text-sm text-[#5C5170]"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Connexion / Session</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[264px] min-w-0 flex flex-col">
        {/* Desktop Top Header */}
        <header className="hidden lg:flex h-[68px] sticky top-0 z-20 px-8 bg-white/95 backdrop-blur-md border-b border-[#E8DEF2] items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0 text-sm">
            <span className="text-[#7A6E8F] whitespace-nowrap shrink-0">
              {mode === 'admin' ? 'Console interne' : 'Portail client'}
            </span>
            <span className="text-[#D4C2E8]" aria-hidden="true">/</span>
            <span className="font-semibold text-[#0D0920] truncate">{title}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {mode === 'client' ? (
              <Link href="/interventions/new">
                <Button variant="primary" size="sm" iconLeft={<Plus className="w-4 h-4" />}>
                  Créer une intervention
                </Button>
              </Link>
            ) : (
              <Link href="/admin/dossiers">
                <Button variant="secondary" size="sm">
                  File d’atelier
                </Button>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 lg:mb-8">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#25005B]">
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-1 text-sm text-[#5C5170] max-w-2xl leading-relaxed">
                  {subtitle}
                </p>
              ) : null}
            </div>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (64px) */}
      <nav
        aria-label="Navigation rapide mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-[#E8DEF2] grid grid-cols-4 pb-safe"
      >
        {mobileBottomItems.map((entry) => {
          const Icon = entry.icon;
          const active = isActive(entry);
          return (
            <Link
              key={entry.href}
              href={entry.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] font-medium transition-colors',
                active ? 'text-[#6D00D9] font-semibold' : 'text-[#5C5170]'
              )}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate">{entry.mobileLabel ?? entry.label}</span>
            </Link>
          );
        })}
      </nav>

      {!liveApi ? <DemoDrawer /> : null}
      <ToastLiveRegion toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
