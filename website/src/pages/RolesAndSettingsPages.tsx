import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Eye,
  Trash2,
  CheckCheck,
  CreditCard,
  Zap,
  RefreshCw,
  Download,
  Building2,
  User,
  ChevronRight,
  Bell,
  Sun,
  Moon,
  Shield,
  Server,
  Database,
  Workflow,
  LogOut,
  Globe,
} from 'lucide-react';
import { api, getApiBaseUrl, itemId, setApiBaseUrl, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { InstallGuideModal } from '../components/InstallPromptModal';
import { EmptyState, LoadingState, Modal, PageHeader, StatusBadge, formatDateTime } from '../components/ui';
import type { CompanyRole, NotificationItem } from '../types/erp';

const ALL_PERMS = [
  'home_orders',
  'home_production',
  'home_machines',
  'home_materials',
  'home_quality',
  'home_dispatch',
  'mgmt_purchase',
  'mgmt_maintenance',
  'mgmt_staff',
  'mgmt_roles',
  'mgmt_reports',
  'mgmt_settings',
];

export function RolesPage() {
  const { startRolePreview, toast } = useApp();
  const [roles, setRoles] = useState<CompanyRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [perms, setPerms] = useState<string[]>(['home_orders', 'home_production']);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.getCollection<CompanyRole>('company_roles', { limit: 100 }).catch(() => []);
      setRoles(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('company_roles', {
        id: uid('role'),
        name,
        permissions: perms,
        created_at: Date.now(),
      });
      toast('Role created', 'success');
      setOpen(false);
      setName('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Roles & Access Control"
        subtitle="Define RBAC permission sets and preview role restrictions live"
        actions={
          <button
            onClick={() => setOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Role
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : roles.length === 0 ? (
        <EmptyState title="No custom roles configured" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((r) => (
            <div key={itemId(r)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white">{r.name}</h3>
                <button
                  onClick={() => startRolePreview(r)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {(r.permissions || []).slice(0, 6).map((p) => (
                  <span key={p} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                    {p}
                  </span>
                ))}
                {(r.permissions || []).length > 6 && (
                  <span className="text-[11px] text-slate-400">+{r.permissions.length - 6} more</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} title="Create Custom Role" onClose={() => setOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Role Name *</label>
            <input
              required
              placeholder="e.g. Shift Supervisor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">Permissions</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_PERMS.map((p) => (
                <label key={p} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={perms.includes(p)}
                    onChange={(e) =>
                      setPerms((prev) => (e.target.checked ? [...prev, p] : prev.filter((x) => x !== p)))
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Save Role</button>
        </form>
      </Modal>
    </div>
  );
}

export function NotificationsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.getCollection<NotificationItem>('notifications', { limit: 100 }).catch(() => []);
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    for (const n of items.filter((i) => !i.is_read)) {
      await api.updateCollectionItem('notifications', itemId(n), { is_read: true }).catch(() => {});
    }
    toast('All alerts marked read', 'success');
    load();
  };

  const remove = async (n: NotificationItem) => {
    await api.deleteCollectionItem('notifications', itemId(n));
    load();
  };

  return (
    <div>
      <PageHeader
        title="Notifications & Alerts"
        subtitle="Machine breakdowns, low stock warnings, and QC escalations"
        actions={
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState title="No notifications" />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={itemId(n)}
              className={`flex items-start justify-between gap-4 rounded-xl border p-4 ${
                n.is_read
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-blue-300 bg-blue-50/40 dark:border-blue-900 dark:bg-blue-950/20'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{n.title}</span>
                  <StatusBadge status={n.severity} />
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
                <span className="text-xs text-slate-400">{formatDateTime(n.created_at)}</span>
              </div>
              <button onClick={() => remove(n)} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const PIPELINE_STAGES = [
  { step: '1. Order & QC Lock', desc: 'Create Work Orders from Production Plans; Pre-Production QC must PASS before floor start.' },
  { step: '2. Material & BOM', desc: 'Bill of Materials defines raw material per unit; recording output deducts stock automatically.' },
  { step: '3. Shop Floor & Machines', desc: 'Assign operators across Morning/Evening/Night shifts and track machine run/breakdown state.' },
  { step: '4. Quality & Rework', desc: 'Log defects into Rework Queue and complete corrective inspections before warehousing.' },
  { step: '5. Finished Goods & Dispatch', desc: 'Warehouse intake & delivery challans automatically deduct ready finished goods on dispatch.' },
  { step: '6. Purchase & Analytics', desc: 'Inward GRNs replenish raw material stock; Reports Center exports live CSV/JSON snapshots.' },
];

export function SettingsPage() {
  const {
    company,
    user,
    impersonatedStaff,
    previewRole,
    exitPreview,
    subscription,
    refreshSubscription,
    isDark,
    themeMode,
    setThemeMode,
    logout,
    hasPermission,
    toast,
  } = useApp();
  const navigate = useNavigate();
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState(() => localStorage.getItem('mfg_web_lang') || 'EN');
  const [companyModal, setCompanyModal] = useState(false);
  const [workflowModal, setWorkflowModal] = useState(false);
  const [apiModal, setApiModal] = useState(false);
  const [dataModal, setDataModal] = useState(false);
  const { isInstalled, isIos, guideOpen, setGuideOpen, triggerInstall } = usePwaInstall();

  const companyName = company?.name || user?.companyName || 'Manufacturing Plant';
  const companyCode = company?.company_code || user?.companyCode || user?.companyId || 'ERP';
  const activeName = impersonatedStaff?.name || user?.name || 'User';
  const activeRole = previewRole?.name || impersonatedStaff?.role || user?.role || 'ADMIN';

  const handleLanguage = (next: 'EN' | 'HI') => {
    setLang(next);
    localStorage.setItem('mfg_web_lang', next);
    toast(next === 'HI' ? 'भाषा हिंदी चुनी गई (Preference saved)' : 'Language set to English', 'info');
  };

  const handleSaveApi = async () => {
    setApiBaseUrl(apiUrl);
    try {
      const h = await api.getHealth();
      toast(`Connected! DB: ${h.mongo || 'ok'}`, 'success');
      setApiModal(false);
    } catch (err: any) {
      toast(`Saved URL, but ping failed: ${err.message}`, 'error');
    }
  };

  const handleCashfreePay = async (plan: 'PRO_ANNUAL' | 'PRO_MONTHLY') => {
    setBusy(true);
    try {
      const amount = plan === 'PRO_ANNUAL' ? 24999 : 2499;
      const orderRes = await api.createCashfreeOrder(plan, amount);
      const data = orderRes?.data || orderRes;
      const orderId = data?.orderId || `order_${Date.now()}`;
      const stubMode = Boolean(data?.stubMode);

      if (stubMode || !(window as any).Cashfree || !data?.paymentSessionId) {
        await api.verifyCashfreePayment(orderId, plan, true);
        await refreshSubscription();
        toast('Subscription activated via Cashfree Sandbox!', 'success');
      } else {
        const cashfree = (window as any).Cashfree({ mode: 'sandbox' });
        await cashfree.checkout({
          paymentSessionId: data.paymentSessionId,
          redirectTarget: '_modal',
        });
        await api.verifyCashfreePayment(orderId, plan, false);
        await refreshSubscription();
        toast('Payment verified & Pro plan activated!', 'success');
      }
    } catch (err: any) {
      toast(err.message || 'Payment failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleInstantRenew = async () => {
    setBusy(true);
    try {
      await api.renewSubscription('PRO_ANNUAL');
      await refreshSubscription();
      toast('Pro Annual activated!', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportAll = async () => {
    setBusy(true);
    try {
      const dump = await api.getAllDatabase();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `manufacturing-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Full database backup exported', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    if (!confirm('Reset and re-seed MongoDB demo data?')) return;
    setBusy(true);
    try {
      await api.resetDemoData();
      toast('Demo database re-seeded', 'success');
      setDataModal(false);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClearDb = async () => {
    if (!confirm('WARNING: This will wipe all data in the database. Continue?')) return;
    setBusy(true);
    try {
      await api.clearAllData();
      toast('Database cleared', 'info');
      setDataModal(false);
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Profile & Account" subtitle="Company profile, subscription, app preferences, and system tools" />

      {/* Active Impersonation Card */}
      {(impersonatedStaff || previewRole) && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400 bg-amber-50 p-4 dark:bg-amber-950/40">
          <div>
            <div className="text-sm font-bold text-amber-900 dark:text-amber-200">
              {impersonatedStaff ? `Viewing as: ${impersonatedStaff.name}` : `Previewing Role: ${previewRole?.name}`}
            </div>
            <div className="text-xs text-amber-700 dark:text-amber-300">Role: {activeRole}</div>
          </div>
          <button
            onClick={exitPreview}
            className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
          >
            Exit View
          </button>
        </div>
      )}

      {/* 1. Company Profile Card */}
      <button
        onClick={() => setCompanyModal(true)}
        className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="text-base font-bold text-slate-900 dark:text-white">{companyName}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Company Code: <strong className="text-slate-800 dark:text-slate-200">{companyCode}</strong>
            </div>
            <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400">
              <User className="h-3.5 w-3.5" />
              {activeName} ({activeRole})
            </div>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 text-slate-400" />
      </button>

      {/* 2. Quick 4-Stat Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Company Code</div>
          <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{companyCode}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Plan Status</div>
          <div className="mt-1"><StatusBadge status={subscription.status} /></div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Days Left</div>
          <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{subscription.daysLeft} days</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-semibold uppercase text-slate-400">Active Role</div>
          <div className="mt-1 truncate text-sm font-bold text-blue-600 dark:text-blue-400">{activeRole}</div>
        </div>
      </div>

      {/* 3. Subscription & Cashfree Billing */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Subscription & Billing</h2>
            <p className="text-xs text-slate-500">
              {subscription.plan} • {subscription.daysLeft} days remaining
            </p>
          </div>
          <StatusBadge status={subscription.status} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            disabled={busy}
            onClick={() => handleCashfreePay('PRO_ANNUAL')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            <CreditCard className="h-4 w-4" /> Pay Pro Annual (₹24,999)
          </button>
          <button
            disabled={busy}
            onClick={() => handleCashfreePay('PRO_MONTHLY')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 px-4 py-2 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
          >
            Pay Monthly (₹2,499)
          </button>
          <button
            disabled={busy}
            onClick={handleInstantRenew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Zap className="h-4 w-4" /> Instant Test Unlock
          </button>
        </div>
      </div>

      {/* 4. App Preferences */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">App Preferences</h3>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Language / भाषा</div>
                <div className="text-xs text-slate-500">Choose application language</div>
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['EN', 'HI'] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => handleLanguage(l)}
                  className={`rounded-md px-3 py-1 text-xs font-bold ${
                    lang === l ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {l === 'EN' ? 'EN' : 'हिंदी'}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => navigate('/notifications')}
            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Notifications</div>
                <div className="text-xs text-slate-500">Manage production alerts & updates</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Theme</div>
                <div className="text-xs text-slate-500">Choose app appearance</div>
              </div>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['light', 'dark', 'system'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setThemeMode(m)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold capitalize ${
                    themeMode === m ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Tools & System */}
      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Tools & System</h3>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => setWorkflowModal(true)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                <Workflow className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-sky-600 dark:text-sky-400">How Platform Works (Visual Guide)</div>
                <div className="text-xs text-slate-500">Visual flow of modules & floor pipeline</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-sky-500" />
          </button>

          {hasPermission('mgmt_roles') && (
            <button
              onClick={() => navigate('/roles')}
              className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-400">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">Account Security & Roles</div>
                  <div className="text-xs text-slate-500">Access roles and permissions (RBAC)</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          )}

          <button
            onClick={() => setApiModal(true)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950 dark:text-teal-400">
                <Server className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white">Backend API URL</div>
                <div className="truncate text-xs text-slate-500">{getApiBaseUrl()}</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          <button
            onClick={() => setDataModal(true)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">Data Management & Simulator</div>
                <div className="text-xs text-slate-500">Export data, reset demo data, or wipe database</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          {!isInstalled && (
            <button
              onClick={triggerInstall}
              className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                  <Download className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-blue-600 dark:text-blue-400">Download / Install Web App</div>
                  <div className="text-xs text-slate-500">Install on home screen for native-like experience</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-blue-500" />
            </button>
          )}
        </div>
      </div>

      {/* 6. Log Out Card */}
      <button
        onClick={() => {
          if (confirm(`Log out from ${companyName}?`)) {
            logout();
            navigate('/login');
          }
        }}
        className="flex w-full items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-left transition hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:hover:bg-rose-950/60"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900 dark:text-rose-300">
          <LogOut className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-bold text-rose-700 dark:text-rose-300">Log Out</div>
          <div className="text-xs text-rose-600/80 dark:text-rose-400">Sign out of {companyName}</div>
        </div>
      </button>

      {/* Modals */}
      <Modal open={companyModal} title="Company & Account Details" onClose={() => setCompanyModal(false)}>
        <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Company Name</span>
            <strong>{companyName}</strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Company Code</span>
            <strong>{companyCode}</strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Industry</span>
            <strong>{company?.industry || 'Discrete Manufacturing'}</strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-2 dark:border-slate-800">
            <span className="text-slate-500">Signed-in User</span>
            <strong>{activeName}</strong>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-500">Role</span>
            <strong>{activeRole}</strong>
          </div>
        </div>
      </Modal>

      <Modal open={workflowModal} title="How Platform Works (Floor Pipeline)" onClose={() => setWorkflowModal(false)}>
        <div className="space-y-3">
          {PIPELINE_STAGES.map((st) => (
            <div key={st.step} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-sm font-bold text-blue-600 dark:text-blue-400">{st.step}</div>
              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{st.desc}</div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={apiModal} title="Backend API URL" onClose={() => setApiModal(false)}>
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">API Base URL</label>
            <input
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            onClick={handleSaveApi}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Test & Save API URL
          </button>
        </div>
      </Modal>

      <Modal open={dataModal} title="Data Management & Simulator" onClose={() => setDataModal(false)}>
        <div className="space-y-3">
          <button
            disabled={busy}
            onClick={handleExportAll}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Export Full JSON Backup
          </button>
          <button
            disabled={busy}
            onClick={handleResetDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-50 dark:text-amber-300"
          >
            <RefreshCw className="h-4 w-4" /> Reset & Re-Seed Demo Data
          </button>
          <button
            disabled={busy}
            onClick={handleClearDb}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500 py-2.5 text-sm font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" /> Wipe / Clear Database
          </button>
        </div>
      </Modal>

      <InstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} isIos={isIos} />
    </div>
  );
}

