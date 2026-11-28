import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Factory,
  Cpu,
  Wrench,
  ShieldCheck,
  Boxes,
  Package,
  PackageCheck,
  ShoppingCart,
  Truck,
  Users,
  BarChart3,
  KeyRound,
  Settings,
  Bell,
  Search,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Server,
  AlertTriangle,
  Download,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, getApiBaseUrl, PRESET_API_URLS, setApiBaseUrl } from '../api/client';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { InstallGuideModal } from './InstallPromptModal';
import { Modal } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  perm?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
      { to: '/tasks', label: 'Tasks & Activity', icon: <CheckSquare className="h-4 w-4" /> },
      { to: '/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
    ],
  },
  {
    title: 'Production & Floor',
    items: [
      { to: '/production', label: 'Production Hub', icon: <Factory className="h-4 w-4" />, perm: 'home_orders' },
      { to: '/machines', label: 'Machines Fleet', icon: <Cpu className="h-4 w-4" />, perm: 'home_machines' },
      { to: '/maintenance', label: 'Maintenance', icon: <Wrench className="h-4 w-4" />, perm: 'mgmt_maintenance' },
      { to: '/quality', label: 'Quality & Rework', icon: <ShieldCheck className="h-4 w-4" />, perm: 'home_quality' },
    ],
  },
  {
    title: 'Inventory & Supply',
    items: [
      { to: '/inventory', label: 'Stock & Materials', icon: <Boxes className="h-4 w-4" />, perm: 'home_materials' },
      { to: '/products', label: 'Products & BOM', icon: <Package className="h-4 w-4" />, perm: 'home_materials' },
      { to: '/finished-goods', label: 'Finished Goods', icon: <PackageCheck className="h-4 w-4" />, perm: 'home_dispatch' },
      { to: '/purchase', label: 'Purchase & GRN', icon: <ShoppingCart className="h-4 w-4" />, perm: 'mgmt_purchase' },
      { to: '/dispatch', label: 'Dispatch & Clients', icon: <Truck className="h-4 w-4" />, perm: 'home_dispatch' },
    ],
  },
  {
    title: 'People & Analytics',
    items: [
      { to: '/staff', label: 'Staff & Attendance', icon: <Users className="h-4 w-4" />, perm: 'mgmt_staff' },
      { to: '/reports', label: 'Reports & OEE', icon: <BarChart3 className="h-4 w-4" />, perm: 'mgmt_reports' },
      { to: '/roles', label: 'Roles & Access', icon: <KeyRound className="h-4 w-4" />, perm: 'mgmt_roles' },
      { to: '/settings', label: 'Settings & Billing', icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

export function Layout() {
  const {
    user,
    company,
    impersonatedStaff,
    previewRole,
    exitPreview,
    hasPermission,
    subscription,
    isDark,
    toggleTheme,
    logout,
    toast,
  } = useApp();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCat, setSearchCat] = useState('All');
  const [searchIndex, setSearchIndex] = useState<Array<{ type: string; title: string; sub: string; route: string; keywords: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [serverModal, setServerModal] = useState(false);
  const [customUrl, setCustomUrl] = useState(getApiBaseUrl());
  const [pingStatus, setPingStatus] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(() => sessionStorage.getItem('mfg_install_dismissed') === '1');
  const { isInstalled, isIos, guideOpen, setGuideOpen, triggerInstall } = usePwaInstall();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    const loadSearchIndex = async () => {
      setSearching(true);
      try {
        const [
          staff,
          machines,
          orders,
          plans,
          materials,
          products,
          finishedGoods,
          maintenance,
          dispatch,
          customers,
          suppliers,
          purchaseOrders,
          tasks,
        ] = await Promise.all([
          api.getCollection('staff', { limit: 200 }).catch(() => []),
          api.listMachines({ limit: 150 }).catch(() => []),
          api.getCollection('production_orders', { limit: 150 }).catch(() => []),
          api.getCollection('production_plans', { limit: 100 }).catch(() => []),
          api.getCollection('materials', { limit: 200 }).catch(() => []),
          api.getCollection('products', { limit: 150 }).catch(() => []),
          api.getCollection('finished_goods', { limit: 150 }).catch(() => []),
          api.getCollection('maintenance_orders', { limit: 100 }).catch(() => []),
          api.getCollection('dispatch_orders', { limit: 150 }).catch(() => []),
          api.getCollection('customers', { limit: 100 }).catch(() => []),
          api.getCollection('suppliers', { limit: 100 }).catch(() => []),
          api.getCollection('purchase_orders', { limit: 100 }).catch(() => []),
          api.getCollection('tasks', { limit: 100 }).catch(() => []),
        ]);

        if (!active) return;
        const items: Array<{ type: string; title: string; sub: string; route: string; keywords: string }> = [];

        staff.forEach((s: any) =>
          items.push({
            type: 'Person',
            title: s.name || s.employee_code,
            sub: `${s.employee_code || ''} • ${s.role || 'Staff'} • ${s.shift || 'Morning'} Shift`,
            route: '/staff',
            keywords: `${s.name || ''} ${s.employee_code || ''} ${s.role || ''} ${s.shift || ''} ${s.phone || ''}`.toLowerCase(),
          })
        );

        machines.forEach((m: any) =>
          items.push({
            type: 'Machine',
            title: `${m.code || ''} — ${m.name || ''}`,
            sub: `${m.status || 'IDLE'} • Operator: ${m.current_operator || 'Unassigned'}`,
            route: '/machines',
            keywords: `${m.code || ''} ${m.name || ''} ${m.type || ''} ${m.status || ''} ${m.current_operator || ''}`.toLowerCase(),
          })
        );

        orders.forEach((o: any) =>
          items.push({
            type: 'Order',
            title: o.order_number || 'Work Order',
            sub: `${o.product_name || o.product_id || ''} • ${o.status} • Qty ${o.produced_quantity ?? 0}/${o.target_quantity ?? 0}`,
            route: '/production',
            keywords: `${o.order_number || ''} ${o.product_name || ''} ${o.status || ''} ${o.priority || ''}`.toLowerCase(),
          })
        );

        plans.forEach((p: any) =>
          items.push({
            type: 'Plan',
            title: p.plan_number || 'Plan',
            sub: `${p.product_name || ''} • Target ${p.target_quantity ?? 0} • ${p.status}`,
            route: '/production',
            keywords: `${p.plan_number || ''} ${p.product_name || ''} ${p.status || ''}`.toLowerCase(),
          })
        );

        materials.forEach((m: any) =>
          items.push({
            type: 'Material',
            title: m.name || m.code,
            sub: `${m.code || ''} • Stock: ${m.current_stock ?? 0} ${m.unit || ''}`,
            route: '/inventory',
            keywords: `${m.code || ''} ${m.name || ''} ${m.category || ''} ${m.location || ''}`.toLowerCase(),
          })
        );

        products.forEach((p: any) =>
          items.push({
            type: 'Product',
            title: `${p.code || ''} — ${p.name || ''}`,
            sub: `Unit: ${p.unit || 'pcs'}`,
            route: '/products',
            keywords: `${p.code || ''} ${p.name || ''} ${p.category || ''} ${p.description || ''}`.toLowerCase(),
          })
        );

        finishedGoods.forEach((fg: any) =>
          items.push({
            type: 'Finished Good',
            title: fg.product_name || fg.product_id,
            sub: `Avail: ${fg.available_quantity ?? 0} ${fg.unit || 'pcs'} • ${fg.location || 'Warehouse'}`,
            route: '/finished-goods',
            keywords: `${fg.product_name || ''} ${fg.product_code || ''} ${fg.location || ''} ${fg.batch_number || ''}`.toLowerCase(),
          })
        );

        maintenance.forEach((mt: any) =>
          items.push({
            type: 'Maintenance',
            title: `${mt.order_number || ''} — ${mt.machine_name || ''}`,
            sub: `${mt.type || ''} • ${mt.status} • ${mt.issue || ''}`,
            route: '/maintenance',
            keywords: `${mt.order_number || ''} ${mt.machine_name || ''} ${mt.issue || ''} ${mt.type || ''} ${mt.status || ''}`.toLowerCase(),
          })
        );

        dispatch.forEach((d: any) =>
          items.push({
            type: 'Dispatch',
            title: d.dispatch_number || 'Dispatch',
            sub: `${d.customer_name || ''} • ${d.product_name || ''} (${d.quantity ?? 0}) • ${d.status}`,
            route: '/dispatch',
            keywords: `${d.dispatch_number || ''} ${d.customer_name || ''} ${d.product_name || ''} ${d.vehicle_number || ''} ${d.status || ''}`.toLowerCase(),
          })
        );

        customers.forEach((c: any) =>
          items.push({
            type: 'Customer',
            title: c.name,
            sub: `${c.phone || ''} ${c.address || ''}`.trim() || 'Customer',
            route: '/dispatch',
            keywords: `${c.name || ''} ${c.phone || ''} ${c.email || ''} ${c.address || ''}`.toLowerCase(),
          })
        );

        suppliers.forEach((s: any) =>
          items.push({
            type: 'Supplier',
            title: s.name,
            sub: `${s.phone || ''} ${s.email || ''}`.trim() || 'Supplier',
            route: '/purchase',
            keywords: `${s.name || ''} ${s.phone || ''} ${s.email || ''}`.toLowerCase(),
          })
        );

        purchaseOrders.forEach((po: any) =>
          items.push({
            type: 'Purchase',
            title: po.po_number || 'PO',
            sub: `${po.supplier_name || ''} • ${po.status || ''}`,
            route: '/purchase',
            keywords: `${po.po_number || ''} ${po.supplier_name || ''} ${po.status || ''}`.toLowerCase(),
          })
        );

        tasks.forEach((t: any) =>
          items.push({
            type: 'Task',
            title: t.title || 'Task',
            sub: `${t.category || ''} • ${t.priority || ''} • ${t.status || ''}`,
            route: '/tasks',
            keywords: `${t.title || ''} ${t.category || ''} ${t.description || ''} ${t.status || ''}`.toLowerCase(),
          })
        );

        NAV_GROUPS.forEach((g) =>
          g.items.forEach((nav) =>
            items.push({
              type: 'Module',
              title: nav.label,
              sub: `Open ${g.title} → ${nav.label}`,
              route: nav.to,
              keywords: `${nav.label} ${g.title}`.toLowerCase(),
            })
          )
        );

        setSearchIndex(items);
      } finally {
        if (active) setSearching(false);
      }
    };
    loadSearchIndex();
    return () => {
      active = false;
    };
  }, [searchOpen]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return searchIndex
      .filter((item) => {
        if (searchCat !== 'All' && item.type !== searchCat) return false;
        if (!q) return item.type === 'Module';
        return item.keywords.includes(q);
      })
      .slice(0, 25);
  }, [searchIndex, searchTerm, searchCat]);

  const testPing = async (urlToTest: string) => {
    setApiBaseUrl(urlToTest);
    setCustomUrl(urlToTest);
    setPingStatus('Testing...');
    const t0 = performance.now();
    try {
      const res = await api.getHealth();
      const ms = Math.round(performance.now() - t0);
      setPingStatus(`Connected (${ms}ms) • DB: ${res.mongo || 'ok'}`);
      toast('Backend URL updated & verified', 'success');
    } catch (e: any) {
      setPingStatus(`Failed: ${e.message}`);
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">Manufacturing ERP</div>
            <div className="text-[11px] font-medium text-slate-400">
              {company?.company_code || user?.companyCode || 'Web Portal'}
            </div>
          </div>
        </div>
        <button onClick={() => setSidebarOpen(false)} className="rounded-lg p-1 text-slate-400 lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const allowed = hasPermission(item.perm);
                return (
                  <NavLink
                    key={item.to}
                    to={allowed ? item.to : '#'}
                    onClick={(e) => {
                      if (!allowed) {
                        e.preventDefault();
                        toast('Permission restricted for your current role', 'error');
                        return;
                      }
                      setSidebarOpen(false);
                    }}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                        !allowed
                          ? 'cursor-not-allowed opacity-45 text-slate-500'
                          : isActive
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {!allowed && <span className="text-[10px] text-slate-500">Locked</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-800/70 px-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-white">{user?.name}</div>
            <div className="truncate text-[11px] text-slate-400">{user?.role}</div>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            title="Sign Out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-64">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {(impersonatedStaff || previewRole) && (
          <div className="flex items-center justify-between bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">
            <span>
              {impersonatedStaff
                ? `Impersonating Staff: ${impersonatedStaff.name} (${impersonatedStaff.role})`
                : `Previewing Role: ${previewRole?.name}`}
            </span>
            <button
              onClick={exitPreview}
              className="rounded bg-slate-950 px-2.5 py-0.5 text-white hover:bg-slate-800"
            >
              Exit Preview
            </button>
          </div>
        )}

        {subscription.status === 'EXPIRED' && (
          <div className="flex items-center justify-between bg-rose-600 px-4 py-2 text-xs font-semibold text-white">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Trial expired. Renew subscription in Settings & Billing to unlock full operations.
            </span>
            <button
              onClick={() => navigate('/settings')}
              className="rounded-md bg-white px-3 py-1 font-bold text-rose-700 hover:bg-rose-50"
            >
              Renew Plan
            </button>
          </div>
        )}

        {/* Topbar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search orders, machines, materials, products...</span>
              <span className="sm:hidden">Search...</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isInstalled && (
              <button
                onClick={triggerInstall}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
                title="Install Web App"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden xs:inline sm:inline">Install App</span>
              </button>
            )}

            {import.meta.env.DEV && (
              <button
                onClick={() => setServerModal(true)}
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:flex dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Backend API Endpoint"
              >
                <Server className="h-3.5 w-3.5 text-emerald-500" />
                <span className="max-w-[160px] truncate">{getApiBaseUrl().replace(/^https?:\/\//, '')}</span>
              </button>
            )}

            <button
              onClick={() => navigate('/notifications')}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Toggle Theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-3.5 pb-24 sm:p-6 lg:pb-6">
          <div className="mx-auto max-w-7xl">
            {!isInstalled && !bannerDismissed && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs sm:hidden dark:border-blue-900 dark:bg-blue-950/40">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 dark:text-white">Install Manufacturing ERP App</div>
                  <div className="truncate text-[11px] text-slate-600 dark:text-slate-300">
                    Add to Home Screen for full-screen mobile experience
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={triggerInstall}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white"
                  >
                    Install
                  </button>
                  <button
                    onClick={() => {
                      sessionStorage.setItem('mfg_install_dismissed', '1');
                      setBannerDismissed(true);
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:text-slate-600"
                    aria-label="Dismiss"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar (Home, Tasks, Floor, Profile) */}
        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
          {[
            { to: '/dashboard', label: 'Home', icon: <LayoutDashboard className="h-5 w-5" /> },
            { to: '/tasks', label: 'Tasks', icon: <CheckSquare className="h-5 w-5" /> },
            { to: '/production', label: 'Floor', icon: <Factory className="h-5 w-5" /> },
            { to: '/settings', label: 'Profile', icon: <User className="h-5 w-5" /> },
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold ${
                  isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <InstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} isIos={isIos} />

      {/* Global Search Modal */}
      <Modal open={searchOpen} title="Global ERP Search (Ctrl+K)" onClose={() => setSearchOpen(false)} maxWidth="max-w-2xl">
        <div className="relative">
          <input
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Find person, machine, order, material, customer, supplier, or module..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-9 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {['All', 'Person', 'Machine', 'Order', 'Material', 'Product', 'Dispatch', 'Customer', 'Maintenance', 'Module'].map(
            (cat) => (
              <button
                key={cat}
                onClick={() => setSearchCat(cat)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  searchCat === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="mt-3 max-h-[55vh] space-y-2 overflow-y-auto">
          {searching && <div className="py-4 text-center text-xs text-slate-500">Loading live records...</div>}
          {!searching && searchResults.length === 0 && (
            <div className="py-6 text-center text-xs text-slate-500">No matching records found.</div>
          )}
          {searchResults.map((hit, i) => (
            <button
              key={`${hit.type}-${hit.title}-${i}`}
              onClick={() => {
                setSearchOpen(false);
                navigate(hit.route);
              }}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{hit.title}</div>
                <div className="truncate text-xs text-slate-500">{hit.sub}</div>
              </div>
              <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {hit.type}
              </span>
            </button>
          ))}
        </div>
      </Modal>

      {/* Server Config Modal */}
      <Modal open={serverModal} title="Backend API Endpoint" onClose={() => setServerModal(false)}>
        <div className="space-y-4">
          <div className="space-y-2">
            {PRESET_API_URLS.map((preset) => (
              <button
                key={preset.url}
                onClick={() => testPing(preset.url)}
                className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm ${
                  customUrl === preset.url
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{preset.label}</div>
                  <div className="text-xs text-slate-500">{preset.url}</div>
                </div>
              </button>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-500">Custom API URL</label>
            <div className="flex gap-2">
              <input
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                onClick={() => testPing(customUrl)}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Test & Save
              </button>
            </div>
          </div>
          {pingStatus && <div className="text-xs font-medium text-slate-600 dark:text-slate-300">{pingStatus}</div>}
        </div>
      </Modal>
    </div>
  );
}

