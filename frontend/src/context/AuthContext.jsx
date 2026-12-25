import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authService } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('tg_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('tg_token') || null);
  const [loading, setLoading] = useState(true);
  const lastRefreshRef = useRef(0);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('tg_token');
    localStorage.removeItem('tg_user');
  }, []);

  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem('tg_token');
    if (!savedToken) return null;
    try {
      lastRefreshRef.current = Date.now();
      const res = await authService.getMe();
      setUser(res.data.user);
      localStorage.setItem('tg_user', JSON.stringify(res.data.user));
      return res.data.user;
    } catch (err) {
      if (err.response?.status === 401) {
        logout();
      }
      return null;
    }
  }, [logout]);

  // Validate session on app launch
  useEffect(() => {
    const initAuth = async () => {
      const savedToken = localStorage.getItem('tg_token');
      if (savedToken) {
        try {
          const res = await authService.getMe();
          setUser(res.data.user);
          localStorage.setItem('tg_user', JSON.stringify(res.data.user));
        } catch (err) {
          console.warn('Session expired or invalid:', err);
          logout();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, [logout]);

  // Refresh user on window focus so role changes take effect automatically
  useEffect(() => {
    if (!token) return;
    const handleFocus = () => {
      if (Date.now() - lastRefreshRef.current > 3000) {
        refreshUser();
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [token, refreshUser]);

  const login = async (email, password) => {
    const res = await authService.login({ email, password });
    const { token: receivedToken, user: receivedUser } = res.data;

    setToken(receivedToken);
    setUser(receivedUser);

    localStorage.setItem('tg_token', receivedToken);
    localStorage.setItem('tg_user', JSON.stringify(receivedUser));

    return receivedUser;
  };

  const register = async (formData) => {
    const res = await authService.register(formData);
    return res.data;
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('tg_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        logout,
        updateUser,
        refreshUser,
        isAuthenticated: !!token && !!user,
        isAdmin: user?.role === 'admin',
        isStudent: user?.role === 'student',
        isFaculty: user?.role === 'faculty',
        isAlumni: user?.role === 'alumni',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
