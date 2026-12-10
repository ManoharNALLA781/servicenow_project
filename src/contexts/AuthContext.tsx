import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiFetch, getAuthToken, hasBackendRuntime, setAuthToken } from '../services/api';
import type { UserAccount } from '../types';

interface AuthContextValue {
  user: UserAccount | null;
  demoAccounts: UserAccount[];
  loading: boolean;
  authMode: 'demo-authentication';
  loginWithEmail: (email: string, password: string) => Promise<UserAccount>;
  loginAsDemo: (demoUserId: string) => Promise<UserAccount>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getAuthToken() && hasBackendRuntime()));

  useEffect(() => {
    if (!hasBackendRuntime()) {
      setLoading(false);
      return;
    }
    apiFetch<{ accounts: UserAccount[] }>('/api/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts))
      .catch(() => {});

    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<{ user: UserAccount }>('/api/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => {
        setAuthToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const loginAsDemo = useCallback(async (demoUserId: string) => {
    const res = await apiFetch<{ token: string; user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ demoUserId }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken() && hasBackendRuntime()) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // ignore
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, demoAccounts, loading, authMode: 'demo-authentication', loginWithEmail, loginAsDemo, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    // Graceful fallback when components render in isolated unit tests without AuthProvider
    return {
      user: null,
      demoAccounts: [],
      loading: false,
      authMode: 'demo-authentication' as const,
      loginWithEmail: async () => { throw new Error('AuthProvider not mounted'); },
      loginAsDemo: async () => { throw new Error('AuthProvider not mounted'); },
      logout: async () => {},
    };
  }
  return ctx;
}
