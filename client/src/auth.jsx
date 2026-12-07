import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getToken, setToken } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unread, setUnread] = useState(0);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setReady(true); return; }
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setUnread(data.unreadNotifications);
    } catch (err) {
      if (err.status === 401) { setToken(null); setUser(null); }
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Poll for new notifications while the tab is open.
  useEffect(() => {
    if (!user) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 30000);
    return () => clearInterval(t);
  }, [user, refresh]);

  const signIn = async (path, body) => {
    const data = await api(path, { method: 'POST', body });
    setToken(data.token);
    setUser(data.user);
    await refresh();
    qc.invalidateQueries();
    return data.user;
  };

  const value = {
    user, ready, unread, setUnread, refresh,
    isStaff: user && (user.role === 'admin' || user.role === 'moderator'),
    login: (login, password) => signIn('/auth/login', { login, password }),
    register: (body) => signIn('/auth/register', body),
    logout: () => { setToken(null); setUser(null); setUnread(0); qc.invalidateQueries(); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
