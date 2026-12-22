import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, Company } from '@financepro/shared';
import { api, ApiError } from '../services/api';

interface AuthContextValue {
  user: User | null;
  company: Company | null;
  companies: Company[];
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithPosteKey: (securityKey: string, posteId?: string) => Promise<{ posteId: string }>;
  register: (dto: { name: string; email: string; password: string; companyName: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshCompany: () => Promise<void>;
  applyCompanyUpdate: (updatedCompany: Company) => void;
  switchCompany: (companyId: string) => Promise<void>;
  createCompany: (dto: { name: string; legalForm?: string; country?: string; currency?: string }) => Promise<Company>;
  removeCompany: (companyId: string) => Promise<void>;
  setSession: (user: User, company: Company, companies?: Company[]) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const applySession = useCallback((res: { user: User | null; company: Company | null; companies?: Company[] }) => {
    setUser(res.user);
    setCompany(res.company);
    if (res.companies) {
      setCompanies(res.companies);
    } else if (res.company) {
      setCompanies((prev) => (prev.some((c) => c.id === res.company!.id) ? prev.map((c) => (c.id === res.company!.id ? res.company! : c)) : [res.company!]));
    } else {
      setCompanies([]);
    }
  }, []);

  useEffect(() => {
    api
      .getMe()
      .then((res) => applySession(res))
      .catch(() => {
        setUser(null);
        setCompany(null);
        setCompanies([]);
      })
      .finally(() => setIsLoading(false));
  }, [applySession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    applySession(res);
  }, [applySession]);

  const loginWithPosteKey = useCallback(async (securityKey: string, posteId?: string) => {
    const res = await api.loginWithPosteKey(securityKey, posteId);
    applySession(res);
    return { posteId: res.posteId };
  }, [applySession]);

  const register = useCallback(async (dto: { name: string; email: string; password: string; companyName: string }) => {
    const res = await api.register(dto);
    applySession(res);
  }, [applySession]);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    setCompany(null);
    setCompanies([]);
  }, []);

  const refreshCompany = useCallback(async () => {
    const res = await api.getMe();
    applySession(res);
  }, [applySession]);

  const applyCompanyUpdate = useCallback((updatedCompany: Company) => {
    if (!updatedCompany?.id) return;
    setCompany((prev) => (prev && prev.id === updatedCompany.id ? { ...prev, ...updatedCompany } : updatedCompany));
    setCompanies((prev) =>
      prev.some((c) => c.id === updatedCompany.id)
        ? prev.map((c) => (c.id === updatedCompany.id ? { ...c, ...updatedCompany } : c))
        : prev,
    );
  }, []);

  const switchCompany = useCallback(async (companyId: string) => {
    const res = await api.switchCompany(companyId);
    applySession(res);
  }, [applySession]);

  const createCompany = useCallback(async (dto: { name: string; legalForm?: string; country?: string; currency?: string }) => {
    const res = await api.createCompany(dto);
    applySession(res);
    return res.company;
  }, [applySession]);

  const removeCompany = useCallback(async (companyId: string) => {
    const res = await api.removeCompany(companyId);
    applySession(res);
  }, [applySession]);

  const setSession = useCallback((nextUser: User, nextCompany: Company, nextCompanies?: Company[]) => {
    applySession({ user: nextUser, company: nextCompany, companies: nextCompanies });
  }, [applySession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        companies,
        isLoading,
        login,
        loginWithPosteKey,
        register,
        logout,
        refreshCompany,
        applyCompanyUpdate,
        switchCompany,
        createCompany,
        removeCompany,
        setSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l’intérieur de AuthProvider');
  }
  return ctx;
}


