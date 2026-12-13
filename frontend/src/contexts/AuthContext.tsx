import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { adminApi } from '../lib/api';
import { isNetworkError, session, type SessionUser } from '../lib/http';
import * as offline from '../lib/offline/engine';
import { disablePush } from '../lib/push';

type User = SessionUser;

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  /** `force`: log out even if some offline changes were not sent yet. */
  logout: (force?: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Restore the session instantly from the device — works offline and avoids
  // a login screen / loading flash every time the app is opened.
  const [user, setUser] = useState<User | null>(() => (session.getToken() ? session.getUser() : null));
  const [isLoading, setIsLoading] = useState(() => !!session.getToken() && !session.getUser());

  useEffect(() => { offline.setUser(user ? { id: user.id, role: user.role } : null); }, [user]);

  useEffect(() => {
    if (!session.getToken()) { setIsLoading(false); return; }
    // Confirm the session with the server in the background (also renews it).
    adminApi.me()
      .then(res => {
        session.save(null, res.data);
        setUser(res.data);
      })
      .catch(err => {
        // Offline / weak connection: keep working with the saved session.
        if (isNetworkError(err)) return;
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          session.clear();
          setUser(null);
        }
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await adminApi.login(email, password);
    session.save(res.data.token, res.data.user);
    setUser(res.data.user);
  };

  const logout = async (force = false) => {
    if (!force && offline.hasUnsyncedWork()) {
      throw new Error('unsynced');
    }
    // Stop push notifications on this device (needs the token, so before logout)
    await disablePush();
    try {
      await adminApi.logout();
    } catch { /* offline: the token simply expires server-side */ }
    finally {
      session.clear();
      await offline.clearAll();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
