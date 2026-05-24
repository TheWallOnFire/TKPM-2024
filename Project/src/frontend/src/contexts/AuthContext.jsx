import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authService, { parseToken } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('ticketbox_token'));
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user && !!token;
  const role = user?.role || null;

  useEffect(() => {
    if (token) {
      const payload = parseToken(token);
      if (payload && payload.exp > Date.now()) {
        authService.getProfile()
          .then(profile => {
            setUser(profile);
          })
          .catch(() => {
            localStorage.removeItem('ticketbox_token');
            setToken(null);
            setUser(null);
          })
          .finally(() => setIsLoading(false));
      } else {
        localStorage.removeItem('ticketbox_token');
        setToken(null);
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email, password) => {
    const result = await authService.login(email, password);
    localStorage.setItem('ticketbox_token', result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(async (data) => {
    const result = await authService.register(data);
    localStorage.setItem('ticketbox_token', result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ticketbox_token');
    setToken(null);
    setUser(null);
  }, []);

  const value = {
    user,
    token,
    role,
    isAuthenticated,
    isLoading,
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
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
