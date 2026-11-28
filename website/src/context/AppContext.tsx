import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  api,
  getStoredCompanyId,
  getStoredToken,
  itemId,
  setStoredCompanyId,
  setStoredToken,
} from '../api/client';
import type { AuthUser, Company, CompanyRole, StaffMember } from '../types/erp';

const STORAGE_USER_KEY = 'mfg_web_user';
const STORAGE_THEME_KEY = 'mfg_web_theme';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface SubscriptionInfo {
  status: 'TRIAL' | 'ACTIVE' | 'EXPIRED' | 'LOADING';
  plan: string;
  daysLeft: number;
  expiresAt?: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: AuthUser | null;
  company: Company | null;
  impersonatedStaff: StaffMember | null;
  previewRole: CompanyRole | null;
  subscription: SubscriptionInfo;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toasts: ToastItem[];
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  toggleTheme: () => void;
  loginAdmin: (emailOrCode: string, password: string) => Promise<void>;
  loginStaff: (companyCode: string, employeeCode: string, pin: string) => Promise<void>;
  registerCompany: (payload: {
    name: string;
    company_code: string;
    email: string;
    password: string;
    phone?: string;
    industry?: string;
  }) => Promise<void>;
  logout: () => void;
  hasPermission: (perm?: string) => boolean;
  startStaffImpersonation: (staff: StaffMember) => void;
  startRolePreview: (role: CompanyRole) => void;
  exitPreview: () => void;
  refreshSubscription: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [company, setCompany] = useState<Company | null>(null);
  const [impersonatedStaff, setImpersonatedStaff] = useState<StaffMember | null>(null);
  const [previewRole, setPreviewRole] = useState<CompanyRole | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    status: 'LOADING',
    plan: 'TRIAL',
    daysLeft: 7,
  });
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'light';
  });
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false
  );
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(STORAGE_THEME_KEY, themeMode);
  }, [isDark, themeMode]);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const refreshSubscription = useCallback(async () => {
    const cid = getStoredCompanyId();
    if (!cid) return;
    try {
      const res = await api.getSubscriptionStatus(cid);
      const rawStatus = String(res?.status || res?.subscription_status || 'TRIAL').toUpperCase();
      const status: SubscriptionInfo['status'] =
        rawStatus === 'ACTIVE' || rawStatus === 'PAID'
          ? 'ACTIVE'
          : rawStatus === 'EXPIRED'
          ? 'EXPIRED'
          : 'TRIAL';
      setSubscription({
        status,
        plan: res?.plan || '7-Day Free Trial',
        daysLeft: Number(res?.daysLeft ?? res?.days_remaining ?? 7),
        expiresAt: res?.expiresAt || res?.trial_ends_at,
      });
    } catch {
      setSubscription((prev) => ({ ...prev, status: 'TRIAL' }));
    }
  }, []);

  useEffect(() => {
    const cid = getStoredCompanyId();
    if (user && cid && getStoredToken()) {
      api.getCompany(cid).then(setCompany).catch(() => {});
      refreshSubscription();
    }
  }, [user, refreshSubscription]);

  const persistSession = (nextUser: AuthUser, token: string, comp?: Company) => {
    setStoredToken(token);
    setStoredCompanyId(nextUser.companyId);
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
    if (comp) setCompany(comp);
  };

  const loginAdmin = async (emailOrCode: string, password: string) => {
    const res = await api.verifyAdmin(emailOrCode.trim(), password);
    if (res?.valid === false || res?.success === false) {
      throw new Error(res?.error || 'Invalid company code/email or password');
    }
    const comp: Company = res?.company || res?.data || res;
    const cid = itemId(comp) || comp.company_code || emailOrCode.trim().toUpperCase();
    const authUser: AuthUser = {
      id: `admin-${cid}`,
      name: comp.name ? `${comp.name} Admin` : 'Company Admin',
      role: 'COMPANY_ADMIN',
      email: comp.email,
      companyId: cid,
      companyCode: comp.company_code,
      companyName: comp.name,
      isAdmin: true,
      permissions: ['*'],
    };
    persistSession(authUser, res?.token || 'web-admin-token', comp);
    await refreshSubscription();
  };

  const loginStaff = async (companyCode: string, employeeCode: string, pin: string) => {
    const companies: Company[] = await api.listCompanies();
    const codeUpper = companyCode.trim().toUpperCase();
    const comp = companies.find(
      (c) =>
        (c.company_code || '').toUpperCase() === codeUpper ||
        itemId(c).toUpperCase() === codeUpper
    );
    if (!comp) throw new Error(`Company "${companyCode}" not found`);

    const cid = itemId(comp) || comp.company_code;
    setStoredCompanyId(cid);
    const [staffList, rolesList] = await Promise.all([
      api.getCollection<StaffMember>('staff', { limit: 500 }),
      api.getCollection<CompanyRole>('company_roles', { limit: 100 }).catch(() => []),
    ]);

    const empUpper = employeeCode.trim().toUpperCase();
    const staff = staffList.find(
      (s) =>
        (s.employee_code || '').toUpperCase() === empUpper ||
        (s.name || '').toUpperCase() === empUpper
    );
    if (!staff) throw new Error(`Employee "${employeeCode}" not found`);
    if (staff.pin && String(staff.pin) !== String(pin.trim())) {
      throw new Error('Invalid PIN');
    }

    const matchedRole = rolesList.find(
      (r) => (r.name || '').toLowerCase() === (staff.role || '').toLowerCase()
    );
    const perms = matchedRole?.permissions?.length
      ? matchedRole.permissions
      : staff.role?.toUpperCase() === 'ADMIN'
      ? ['*']
      : [
          'home_orders',
          'home_production',
          'home_machines',
          'home_materials',
          'home_quality',
          'home_dispatch',
        ];

    const authUser: AuthUser = {
      id: itemId(staff),
      name: staff.name,
      role: staff.role || 'OPERATOR',
      employeeCode: staff.employee_code,
      companyId: cid,
      companyCode: comp.company_code,
      companyName: comp.name,
      isAdmin: staff.role?.toUpperCase() === 'COMPANY_ADMIN',
      permissions: perms,
    };
    persistSession(authUser, 'web-staff-token', comp);
    await refreshSubscription();
  };

  const registerCompany = async (payload: {
    name: string;
    company_code: string;
    email: string;
    password: string;
    phone?: string;
    industry?: string;
  }) => {
    const created = await api.createCompany({
      ...payload,
      company_code: payload.company_code.trim().toUpperCase(),
    });
    const comp: Company = created?.company || created?.data || created;
    const cid = itemId(comp) || payload.company_code.trim().toUpperCase();
    const authUser: AuthUser = {
      id: `admin-${cid}`,
      name: `${comp.name || payload.name} Admin`,
      role: 'COMPANY_ADMIN',
      email: payload.email,
      companyId: cid,
      companyCode: comp.company_code || payload.company_code.trim().toUpperCase(),
      companyName: comp.name || payload.name,
      isAdmin: true,
      permissions: ['*'],
    };
    persistSession(authUser, 'web-admin-token', comp);
    await refreshSubscription();
  };

  const logout = () => {
    setStoredToken(null);
    setStoredCompanyId(null);
    localStorage.removeItem(STORAGE_USER_KEY);
    setUser(null);
    setCompany(null);
    setImpersonatedStaff(null);
    setPreviewRole(null);
  };

  const hasPermission = useCallback(
    (perm?: string) => {
      if (!perm) return true;
      if (previewRole) {
        return previewRole.permissions?.includes('*') || previewRole.permissions?.includes(perm);
      }
      if (impersonatedStaff) {
        const r = (impersonatedStaff.role || '').toUpperCase();
        if (r === 'ADMIN' || r === 'COMPANY_ADMIN' || r === 'MANAGER') return true;
        return perm.startsWith('home_') || perm === 'tasks_view';
      }
      if (!user) return false;
      if (user.isAdmin || user.permissions.includes('*')) return true;
      return user.permissions.includes(perm);
    },
    [user, previewRole, impersonatedStaff]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        company,
        impersonatedStaff,
        previewRole,
        subscription,
        isDark,
        themeMode,
        setThemeMode: (mode: ThemeMode) => setThemeModeState(mode),
        toasts,
        toast,
        toggleTheme: () => setThemeModeState((m) => (m === 'dark' || (m === 'system' && systemDark) ? 'light' : 'dark')),
        loginAdmin,
        loginStaff,
        registerCompany,
        logout,
        hasPermission,
        startStaffImpersonation: (staff) => {
          setPreviewRole(null);
          setImpersonatedStaff(staff);
          toast(`Viewing as ${staff.name} (${staff.role})`, 'info');
        },
        startRolePreview: (role) => {
          setImpersonatedStaff(null);
          setPreviewRole(role);
          toast(`Previewing role: ${role.name}`, 'info');
        },
        exitPreview: () => {
          setImpersonatedStaff(null);
          setPreviewRole(null);
        },
        refreshSubscription,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

