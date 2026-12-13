import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../services/api';
import type { AdminUser } from '../types';

interface SetupStatus {
  dbConnected: boolean;
  dbConfigured: boolean;
  dbError: string | null;
  setupRequired: boolean;
}

interface AuthContextValue {
  admin: AdminUser | null;
  loading: boolean;
  setupStatus: SetupStatus;
  refreshSetupStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  setupFirstAdmin: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateAdminProfile: (fullName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupStatus, setSetupStatus] = useState<SetupStatus>({
    dbConnected: false,
    dbConfigured: false,
    dbError: null,
    setupRequired: false,
  });

  const refreshSetupStatus = useCallback(async () => {
    try {
      const status = await apiRequest<{
        success: boolean;
        dbConnected: boolean;
        dbConfigured: boolean;
        dbError: string | null;
        setupRequired: boolean;
      }>('/api/auth/setup-status');
      setSetupStatus({
        dbConnected: status.dbConnected,
        dbConfigured: status.dbConfigured,
        dbError: status.dbError,
        setupRequired: status.setupRequired,
      });
    } catch {
      setSetupStatus({
        dbConnected: false,
        dbConfigured: false,
        dbError: 'Unable to reach backend API.',
        setupRequired: false,
      });
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initAuth() {
      await refreshSetupStatus();
      try {
        const res = await apiRequest<{ success: boolean; token: string; admin: AdminUser }>(
          '/api/auth/session'
        );
        if (active && res.token && res.admin) {
          setAuthToken(res.token);
          setAdmin(res.admin);
        }
      } catch {
        if (active) {
          setAuthToken(null);
          setAdmin(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    initAuth();
    return () => {
      active = false;
    };
  }, [refreshSetupStatus]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ success: boolean; token: string; admin: AdminUser }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setAuthToken(res.token);
    setAdmin(res.admin);
  };

  const setupFirstAdmin = async (fullName: string, email: string, password: string) => {
    const res = await apiRequest<{ success: boolean; token: string; admin: AdminUser }>(
      '/api/auth/setup',
      {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password }),
      }
    );
    setAuthToken(res.token);
    setAdmin(res.admin);
    await refreshSetupStatus();
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      setAdmin(null);
    }
  };

  const updateAdminProfile = async (fullName: string) => {
    const res = await apiRequest<{ success: boolean; admin: AdminUser }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ fullName }),
    });
    setAdmin(res.admin);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        setupStatus,
        refreshSetupStatus,
        login,
        setupFirstAdmin,
        logout,
        updateAdminProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
