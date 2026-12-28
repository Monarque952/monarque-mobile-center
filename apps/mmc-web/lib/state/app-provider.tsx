'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '@/lib/api/client';
import { shouldUseMocks } from '@/lib/api/config';
import { resetMockDatabase, setMockRuntime } from '@/lib/mocks/mock-adapter';
import { MOCK_USERS } from '@/lib/mocks/data';
import type { DemoScenario, SessionUser, UserRole } from '@/lib/types/openapi-v1';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface AppContextValue {
  user: SessionUser;
  role: UserRole;
  scenario: DemoScenario;
  scenarioTick: number;
  unreadNotifications: number;
  setUnreadNotifications: (count: number) => void;
  demoDrawerOpen: boolean;
  setDemoDrawerOpen: (open: boolean) => void;
  setScenario: (scenario: DemoScenario) => void;
  setRole: (role: UserRole) => void;
  updateSessionUser: (user: SessionUser) => void;
  resetDemo: () => void;
  triggerReload: () => void;
  toasts: ToastMessage[];
  announce: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  signOut: () => Promise<void>;
  authenticated: boolean;
  authLoading: boolean;
  liveApi: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('client');
  const [scenario, setScenarioState] = useState<DemoScenario>('nominal');
  const [user, setUser] = useState<SessionUser>(MOCK_USERS.client);
  const [scenarioTick, setScenarioTick] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(2);
  const [demoDrawerOpen, setDemoDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const liveApi = !shouldUseMocks();
  const [authenticated, setAuthenticated] = useState(!liveApi);
  const [authLoading, setAuthLoading] = useState(liveApi);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const announce = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4800);
  }, []);

  const setScenario = useCallback(
    (next: DemoScenario) => {
      setMockRuntime(next, role);
      setScenarioState(next);
      setScenarioTick((t) => t + 1);
      announce({
        tone: 'info',
        title: 'Scénario de démonstration mis à jour',
        description: `État simulé : ${next}`,
      });
    },
    [role, announce]
  );

  const setRole = useCallback(
    (nextRole: UserRole) => {
      setMockRuntime(scenario, nextRole);
      setRoleState(nextRole);
      setUser(MOCK_USERS[nextRole]);
      setScenarioTick((t) => t + 1);
      announce({
        tone: 'info',
        title: 'Profil actif modifié',
        description: `${MOCK_USERS[nextRole].fullName} (${nextRole})`,
      });
    },
    [scenario, announce]
  );

  const resetDemo = useCallback(() => {
    resetMockDatabase();
    setMockRuntime('nominal', 'client');
    setScenarioState('nominal');
    setRoleState('client');
    setUser(MOCK_USERS.client);
    setUnreadNotifications(2);
    setScenarioTick((t) => t + 1);
    announce({
      tone: 'success',
      title: 'Données de démonstration réinitialisées',
      description: 'Le jeu de données fictif initial a été restauré.',
    });
  }, [announce]);

  const triggerReload = useCallback(() => {
    setScenarioTick((t) => t + 1);
  }, []);

  const signOut = useCallback(async () => {
    await authApi.logout();
    setAuthenticated(false);
    setUser(MOCK_USERS.client);
    announce({
      tone: 'info',
      title: 'Session déconnectée',
      description: 'Vous pouvez vous reconnecter depuis l’écran de connexion.',
    });
  }, [announce]);

  useEffect(() => {
    if (liveApi) return;
    setMockRuntime(scenario, role);
  }, [scenario, role, liveApi]);

  useEffect(() => {
    if (!liveApi) {
      return;
    }
    let active = true;
    void authApi.getSession().then((session) => {
      if (!active) return;
      setUser(session);
      setRoleState(session.role);
      setAuthenticated(true);
    }).catch(() => {
      if (active) setAuthenticated(false);
    }).finally(() => {
      if (active) setAuthLoading(false);
    });
    return () => { active = false; };
  }, [liveApi]);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      role,
      scenario,
      scenarioTick,
      unreadNotifications,
      setUnreadNotifications,
      demoDrawerOpen,
      setDemoDrawerOpen,
      setScenario,
      setRole,
      updateSessionUser: (nextUser) => {
        setUser(nextUser);
        setRoleState(nextUser.role);
        setAuthenticated(true);
      },
      resetDemo,
      triggerReload,
      toasts,
      announce,
      dismissToast,
      signOut,
      authenticated,
      authLoading,
      liveApi,
    }),
    [
      user,
      role,
      scenario,
      scenarioTick,
      unreadNotifications,
      demoDrawerOpen,
      setScenario,
      setRole,
      resetDemo,
      triggerReload,
      toasts,
      announce,
      dismissToast,
      signOut,
      authenticated,
      authLoading,
      liveApi,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp doit être utilisé à l’intérieur de AppProvider.');
  }
  return ctx;
}
