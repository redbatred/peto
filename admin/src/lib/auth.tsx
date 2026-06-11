import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized, tokenStore } from './api';

export interface AdminInfo {
  id: string;
  email: string;
  fullName: string;
}

interface AuthState {
  admin: AdminInfo | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState>(null as never);
export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onUnauthorized.handler = () => setAdmin(null);
    if (!tokenStore.get()) {
      setReady(true);
      return;
    }
    api<AdminInfo>('/me')
      .then(setAdmin)
      .catch(() => tokenStore.clear())
      .finally(() => setReady(true));
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      admin,
      ready,
      login: async (email, password) => {
        const res = await api<{ token: string; admin: AdminInfo }>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        tokenStore.set(res.token);
        setAdmin(res.admin);
      },
      logout: () => {
        tokenStore.clear();
        setAdmin(null);
      },
    }),
    [admin, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
