import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/endpoints';
import {
  clearSession,
  getStoredToken,
  getStoredUser,
  hasEffectiveRole,
  normalizeRoles,
  setSession,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await authApi.me();
      const stored = getStoredUser();
      const merged = { ...me, token: stored?.token || token };
      setSession(merged);
      setUser(merged);
      return merged;
    } catch {
      clearSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (identifier, password) => {
    const auth = await authApi.login(identifier, password);
    setUser(auth);
    return auth;
  };

  const googleLogin = async (payload) => {
    const auth = await authApi.googleLogin(payload);
    setUser(auth);
    return auth;
  };

  const logout = () => {
    clearSession();
    setUser(null);
  };

  const roles = normalizeRoles(user);
  const isAuthenticated = Boolean(user && getStoredToken());
  const isCoordinator = isAuthenticated && hasEffectiveRole(user, 'COORDINATOR');
  const isAdmin = isAuthenticated && hasEffectiveRole(user, 'ADMIN');

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        loading,
        isAuthenticated,
        isCoordinator,
        isAdmin,
        hasRole: (role) => isAuthenticated && hasEffectiveRole(user, role),
        login,
        googleLogin,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
