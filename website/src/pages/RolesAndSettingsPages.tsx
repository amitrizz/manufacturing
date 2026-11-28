import React, { useEffect, useState } from 'react';
import { Plus, Eye, Trash2, CheckCheck, CreditCard, Zap, RefreshCw, Download } from 'lucide-react';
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
          <input
            required
            placeholder="Role Name (e.g. Shift Supervisor)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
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
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">Save Role</button>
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

export function SettingsPage() {
  const { company, user, subscription, refreshSubscription, toast } = useApp();
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [busy, setBusy] = useState(false);
  const { isInstalled, isIos, guideOpen, setGuideOpen, triggerInstall } = usePwaInstall();

  const handleSaveApi = async () => {
    setApiBaseUrl(apiUrl);
    try {
      await api.getHealth();
      toast('Backend URL verified & saved', 'success');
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

      // Verify immediately in sandbox/stub mode or invoke Cashfree JS SDK when live session exists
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

  const handleResetDemo = async () => {
    if (!confirm('Reset and re-seed MongoDB demo data?')) return;
    setBusy(true);
    try {
      await api.resetDemoData();
      toast('Demo database re-seeded', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Settings, Billing & Database" subtitle="Tenant configuration, Cashfree subscription, and API endpoint" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Company & Subscription</h2>
          <div className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <div>Company: <strong>{company?.name || user?.companyName}</strong> ({company?.company_code || user?.companyCode})</div>
            <div className="flex items-center gap-2">
              Plan Status: <StatusBadge status={subscription.status} /> ({subscription.daysLeft} days left)
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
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

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Backend API & Demo Data</h2>
          <div className="mt-3 flex gap-2">
            <input
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              onClick={handleSaveApi}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-blue-600"
            >
              Save
            </button>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              disabled={busy}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
            >
              <RefreshCw className="h-4 w-4" /> Reset & Re-Seed Demo Data
            </button>
            {!isInstalled && (
              <button
                onClick={triggerInstall}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" /> Install Web App
              </button>
            )}
          </div>
        </div>
      </div>

      <InstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} isIos={isIos} />
    </div>
  );
}

