import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService, { parseToken } from '../services/authService';
import { normalizeUser } from '../utils/user';
import { LoadingOverlay } from '../components/LoadingSpinner/LoadingSpinner';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('ticketbox_token'));
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthProcessing, setIsAuthProcessing] = useState(false);

  const isAuthenticated = !!user && !!token;
  const role = user?.role || null;

  useEffect(() => {
    if (token) {
      const payload = parseToken(token);
      if (payload) {
        const expMs = payload.exp < 10000000000 ? payload.exp * 1000 : payload.exp;
        if (expMs > Date.now()) {
          authService.getProfile()
            .then(profile => {
              setUser(normalizeUser(profile));
            })
            .catch(() => {
              localStorage.removeItem('ticketbox_token');
              setToken(null);
              setUser(null);
            })
            .finally(() => setIsLoading(false));
          return;
        }
      }
      localStorage.removeItem('ticketbox_token');
      setToken(null);
      setIsLoading(false);
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email, password) => {
    setIsAuthProcessing(true);
    try {
      const result = await authService.login(email, password);
      localStorage.setItem('ticketbox_token', result.token);
      setToken(result.token);
      const normalized = normalizeUser(result.user);
      setUser(normalized);
      return normalized;
    } finally {
      setIsAuthProcessing(false);
    }
  }, []);

  const loginAdmin = useCallback(async (email, password) => {
    setIsAuthProcessing(true);
    try {
      const result = await authService.adminLogin(email, password);
      localStorage.setItem('ticketbox_token', result.token);
      setToken(result.token);
      const normalized = normalizeUser(result.user);
      setUser(normalized);
      return normalized;
    } finally {
      setIsAuthProcessing(false);
    }
  }, []);

  const register = useCallback(async (data) => {
    setIsAuthProcessing(true);
    try {
      const result = await authService.register(data);
      localStorage.setItem('ticketbox_token', result.token);
      setToken(result.token);
      const normalized = normalizeUser(result.user);
      setUser(normalized);
      return normalized;
    } finally {
      setIsAuthProcessing(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsAuthProcessing(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Small UX delay
      localStorage.removeItem('ticketbox_token');
      setToken(null);
      setUser(null);
    } finally {
      setIsAuthProcessing(false);
    }
  }, []);

  const updateUser = useCallback((updatedFields) => {
    setUser(prev => prev ? normalizeUser({ ...prev, ...updatedFields }) : prev);
  }, []);

  const value = {
    user,
    token,
    role,
    isAuthenticated,
    isLoading,
    login,
    loginAdmin,
    register,
    logout,
    updateUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {isAuthProcessing && <LoadingOverlay text="Đang xử lý..." fullscreen={true} />}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
