import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

export function roleHome(role) {
  switch (role) {
    case 'family':
      return '/family';
    case 'caregiver':
      return '/caregiver';
    case 'doctor':
      return '/doctor';
    case 'admin':
      return '/admin';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  // Restore logged-in user on app start if a token exists
  useEffect(() => {
    const restoreUser = async () => {
      const savedToken = localStorage.getItem('token');
      if (!savedToken) {
        setLoading(false);
        return;
      }

      try {
        const res = await apiRequest('/auth/me');
        setUser(res.data.user);
      } catch {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreUser();
  }, []);

  const login = async (email, password) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const nextToken = res.data.token;
    const nextUser = res.data.user;
    localStorage.setItem('token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const register = async (form) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(form),
    });

    const nextToken = res.data.token;
    const nextUser = res.data.user;
    localStorage.setItem('token', nextToken);
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, logout, roleHome }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
