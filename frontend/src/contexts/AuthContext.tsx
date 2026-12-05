import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { login as loginService, getMe, type AuthUser, type LoginRequest } from "../services/authService";

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

interface AuthProviderProps {
  children: ReactNode;
}

interface StoredSession {
  accessToken: string;
  expiresAt: number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = "danusgo_auth";

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Memulihkan sesi ketika aplikasi pertama kali dibuka.
  useEffect(() => {
    async function restoreSession() {
      try {
        const stored = localStorage.getItem(AUTH_STORAGE_KEY);

        if (!stored) return;

        const session: StoredSession = JSON.parse(stored);

        if (!session.accessToken || !session.expiresAt || Date.now() >= session.expiresAt) {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          return;
        }

        const currentUser = await getMe(session.accessToken);

        setToken(session.accessToken);
        setUser(currentUser);
      } catch {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        setToken(null);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    }

    restoreSession();
  }, []);

  // Login dan simpan token beserta waktu kedaluwarsanya.
  async function handleLogin(credentials: LoginRequest): Promise<AuthUser> {
    setIsLoading(true);

    try {
      const result = await loginService(credentials);

      const session: StoredSession = {
        accessToken: result.access_token,
        expiresAt: Date.now() + result.expires_in * 1000,
      };

      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));

      const currentUser = await getMe(result.access_token);
      setToken(result.access_token);
      setUser(currentUser);

      return currentUser;
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshUser() {
    if (!token) return;
    const currentUser = await getMe(token);
    setUser(currentUser);
  }

  // Logout dan hapus sesi tersimpan.
  function logout() {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        login: handleLogin,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }

  return context;
}
