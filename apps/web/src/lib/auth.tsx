'use client';

/**
 * Auth context. Bootstraps the session from `/auth/me` (which succeeds via the
 * Bearer token or the httpOnly access/refresh cookies), and exposes login,
 * signup, logout, and a `reload` to refresh the tenant after settings changes.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { SignupInput } from '@handwerk40/shared';
import { api, setAccessToken } from './api';
import type { AuthPayload, MeResponse, PublicTenant, PublicUser } from './types';

type Status = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  status: Status;
  user: PublicUser | null;
  tenant: PublicTenant | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<AuthPayload>;
  signup: (input: SignupInput) => Promise<AuthPayload>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  setTenant: (tenant: PublicTenant) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null, tenant: null });
  const booted = useRef(false);

  const bootstrap = useCallback(async () => {
    try {
      const me = await api.get<MeResponse>('/auth/me');
      setState({ status: 'authenticated', user: me.user, tenant: me.tenant });
    } catch {
      setAccessToken(null);
      setState({ status: 'unauthenticated', user: null, tenant: null });
    }
  }, []);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    void bootstrap();
  }, [bootstrap]);

  const login = useCallback(async (email: string, password: string) => {
    const payload = await api.post<AuthPayload>('/auth/login', { email, password });
    setAccessToken(payload.accessToken);
    setState({ status: 'authenticated', user: payload.user, tenant: payload.tenant });
    return payload;
  }, []);

  const signup = useCallback(async (input: SignupInput) => {
    const payload = await api.post<AuthPayload>('/auth/signup', input);
    setAccessToken(payload.accessToken);
    setState({ status: 'authenticated', user: payload.user, tenant: payload.tenant });
    return payload;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* best-effort; clear locally regardless */
    }
    setAccessToken(null);
    setState({ status: 'unauthenticated', user: null, tenant: null });
  }, []);

  const reload = useCallback(async () => {
    const me = await api.get<MeResponse>('/auth/me');
    setState((s) => ({ ...s, status: 'authenticated', user: me.user, tenant: me.tenant }));
  }, []);

  const setTenant = useCallback((tenant: PublicTenant) => {
    setState((s) => ({ ...s, tenant }));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, signup, logout, reload, setTenant }),
    [state, login, signup, logout, reload, setTenant],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
