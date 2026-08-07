import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { adminApi } from '../lib/api';

interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'employee';
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = sessionStorage.getItem('admin_token');
    if (token) {
      adminApi.me()
        .then((res) => setUser(res.data))
        .catch(() => sessionStorage.removeItem('admin_token'))
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    const res = await adminApi.login(email, password);
    sessionStorage.setItem('admin_token', res.data.token);
    setUser(res.data.user);
  };

  const logout = async () => {
    try {
      await adminApi.logout();
    } finally {
      sessionStorage.removeItem('admin_token');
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
