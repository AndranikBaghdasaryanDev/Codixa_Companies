'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { refreshSession, setAccessToken, setOnSessionExpired } from '@/lib/apiClient';
import { authService } from '@/services/authService';
import type { AuthUser } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * `can` mirrors the backend's wildcard logic. It drives UX only — every route
 * is re-checked server-side, so a tampered client gains nothing (§80).
 */
function permits(granted: string[], required: string): boolean {
  if (granted.includes('*') || granted.includes(required)) return true;
  const resource = required.split('.')[0];
  return resource !== undefined && granted.includes(`${resource}.*`);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');

  // On mount there is no access token in memory (it never survives a reload),
  // so the httpOnly refresh cookie is the only way to restore a session.
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const refreshed = await refreshSession();
      if (cancelled) return;
      if (!refreshed) {
        setStatus('anonymous');
        return;
      }
      try {
        const { data } = await authService.me();
        if (cancelled) return;
        setUser(data);
        setStatus('authenticated');
      } catch {
        if (!cancelled) setStatus('anonymous');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // An expired session must not leave a stale `authenticated` behind — the
  // route guard reads this status, so flipping it is what triggers the
  // redirect to /login.
  useEffect(() => {
    setOnSessionExpired(() => {
      setUser(null);
      setStatus('anonymous');
    });
    return () => setOnSessionExpired(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const loggedIn = await authService.login(email, password);
    setUser(loggedIn);
    setStatus('authenticated');
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const refreshUser = useCallback(async () => {
    const { data } = await authService.me();
    setUser(data);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login,
      logout,
      refreshUser,
      can: (permission) => (user ? permits(user.permissions, permission) : false),
    }),
    [user, status, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

export { setAccessToken };
