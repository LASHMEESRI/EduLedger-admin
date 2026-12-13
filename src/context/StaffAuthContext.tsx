import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface StaffPortalUser {
  _id: string;
  staffId: string;
  fullName: string;
  email: string;
  phone?: string;
  handlingSubject: string;
  employmentStatus?: string;
  accountStatus: string;
  dateOfJoining?: string | null;
  lastLoginAt?: string | null;
  role: 'staff';
}

let staffMemoryToken: string | null = null;

export async function staffApiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (staffMemoryToken) {
    headers.set('Authorization', `Bearer ${staffMemoryToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Invalid server response.',
  }));

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Request failed (${response.status})`);
  }

  return payload as T;
}

interface StaffAuthContextValue {
  staffUser: StaffPortalUser | null;
  loading: boolean;
  loginStaff: (email: string, password: string) => Promise<void>;
  signupStaff: (email: string, password: string) => Promise<string>;
  logoutStaff: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | null>(null);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [staffUser, setStaffUser] = useState<StaffPortalUser | null>(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const res = await staffApiRequest<{
        success: boolean;
        data: { staff: StaffPortalUser };
      }>('/api/staff-auth/session');
      setStaffUser(res.data.staff);
    } catch {
      setStaffUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const loginStaff = async (email: string, password: string) => {
    const res = await staffApiRequest<{
      success: boolean;
      data: { staff: StaffPortalUser; token: string };
    }>('/api/staff-auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    staffMemoryToken = res.data.token;
    setStaffUser(res.data.staff);
  };

  const signupStaff = async (email: string, password: string) => {
    const res = await staffApiRequest<{
      success: boolean;
      message: string;
    }>('/api/staff-auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    return res.message;
  };

  const logoutStaff = async () => {
    try {
      await staffApiRequest('/api/staff-auth/logout', { method: 'POST' });
    } finally {
      staffMemoryToken = null;
      setStaffUser(null);
    }
  };

  return (
    <StaffAuthContext.Provider
      value={{ staffUser, loading, loginStaff, signupStaff, logoutStaff }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth() {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) throw new Error('useStaffAuth must be used within StaffAuthProvider');
  return ctx;
}
