import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Cpu,
  AlertTriangle,
  Package,
  Truck,
  Wrench,
  Users,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { api, itemId } from '../api/client';
import { useApp } from '../context/AppContext';
import { KpiCard, LoadingState, PageHeader, StatusBadge, formatDateTime } from '../components/ui';
import type { DashboardStats } from '../types/erp';

export function DashboardPage() {
  const { user, company, subscription, toast } = useApp();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (err: any) {
      toast(err.message || 'Failed to load dashboard stats', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !stats) return <LoadingState label="Loading live factory KPIs..." />;

  const kpis = stats?.kpis || {};
  const machines = stats?.machines || {};
  const trend = stats?.monthlyTrend || [];
  const maxTrend = Math.max(1, ...trend.map((t) => Math.max(t.produced || 0, t.target || 0)));

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.name || 'Operations'}`}
        subtitle={`${company?.name || user?.companyName || 'Manufacturing Plant'} • ${subscription.plan} (${subscription.daysLeft}d left)`}
        actions={
          <button
            onClick={load}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div onClick={() => navigate('/production')} className="cursor-pointer">
          <KpiCard
            label="Active Orders"
            value={kpis.activeOrders ?? 0}
            sub={`${kpis.totalOrders ?? 0} total • ${kpis.completedOrders ?? 0} completed`}
            tone="blue"
            icon={<Factory className="h-5 w-5" />}
          />
        </div>
        <div onClick={() => navigate('/machines')} className="cursor-pointer">
          <KpiCard
            label="Machines Running"
            value={`${machines.running ?? 0} / ${machines.total ?? 0}`}
            sub={`${machines.breakdown ?? 0} breakdown • ${machines.maintenance ?? 0} maintenance`}
            tone="emerald"
            icon={<Cpu className="h-5 w-5" />}
          />
        </div>
        <div onClick={() => navigate('/inventory')} className="cursor-pointer">
          <KpiCard
            label="Low Stock Alerts"
            value={kpis.lowStockCount ?? 0}
            sub="Materials below minimum threshold"
            tone="amber"
            icon={<Package className="h-5 w-5" />}
          />
        </div>
        <div onClick={() => navigate('/quality')} className="cursor-pointer">
          <KpiCard
            label="Pending QC / Dispatch"
            value={`${kpis.pendingQc ?? 0} / ${kpis.readyDispatch ?? 0}`}
            sub={`${kpis.openMaintenance ?? 0} open maintenance tickets`}
            tone="indigo"
            icon={<ShieldCheck className="h-5 w-5" />}
          />
        </div>
      </div>

      {/* Main Middle Section */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Monthly Production Trend */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Monthly Production Output</h2>
              <p className="text-xs text-slate-500">
                Total Produced: {(kpis.totalProduced ?? 0).toLocaleString()} • Rejected:{' '}
                {(kpis.totalRejected ?? 0).toLocaleString()}
              </p>
            </div>
            <button
              onClick={() => navigate('/reports')}
              className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              Full Analytics <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {trend.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">No monthly trend records yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex h-52 min-w-[320px] items-end gap-3 pt-4">
                {trend.map((m) => {
                  const h = Math.max(8, Math.round(((m.produced || 0) / maxTrend) * 160));
                  return (
                    <div key={m.month} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {m.produced ?? 0}
                      </span>
                      <div
                        style={{ height: `${h}px` }}
                        className="w-full max-w-[44px] rounded-t-lg bg-gradient-to-t from-blue-600 to-sky-400 transition-all"
                      />
                      <span className="text-xs font-medium text-slate-500">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quick Shortcuts + Machine Breakdown */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-white">Fleet Status</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
                <div className="text-xs text-emerald-700 dark:text-emerald-300">Running</div>
                <div className="text-xl font-bold text-emerald-800 dark:text-emerald-200">{machines.running ?? 0}</div>
              </div>
              <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
                <div className="text-xs text-slate-600 dark:text-slate-300">Idle</div>
                <div className="text-xl font-bold text-slate-800 dark:text-white">{machines.idle ?? 0}</div>
              </div>
              <div className="rounded-xl bg-rose-50 p-3 dark:bg-rose-950/40">
                <div className="text-xs text-rose-700 dark:text-rose-300">Breakdown</div>
                <div className="text-xl font-bold text-rose-800 dark:text-rose-200">{machines.breakdown ?? 0}</div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
                <div className="text-xs text-amber-700 dark:text-amber-300">Maintenance</div>
                <div className="text-xl font-bold text-amber-800 dark:text-amber-200">{machines.maintenance ?? 0}</div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-white">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => navigate('/production')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <Factory className="h-4 w-4 text-blue-600" /> Production
              </button>
              <button
                onClick={() => navigate('/maintenance')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <Wrench className="h-4 w-4 text-amber-600" /> Maintenance
              </button>
              <button
                onClick={() => navigate('/dispatch')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <Truck className="h-4 w-4 text-emerald-600" /> Dispatch
              </button>
              <button
                onClick={() => navigate('/staff')}
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <Users className="h-4 w-4 text-indigo-600" /> Attendance
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Alerts & Recent Activity */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Active Alerts</h2>
            <button onClick={() => navigate('/notifications')} className="text-xs font-semibold text-blue-600">
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {(stats?.alerts || []).slice(0, 5).map((a) => (
              <div
                key={itemId(a) || a.title}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{a.title}</div>
                    <div className="text-xs text-slate-500">{a.message}</div>
                  </div>
                </div>
                <StatusBadge status={a.severity} />
              </div>
            ))}
            {(stats?.alerts || []).length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500">No active alerts.</div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Activity</h2>
            <button onClick={() => navigate('/tasks')} className="text-xs font-semibold text-blue-600">
              Full Log
            </button>
          </div>
          <div className="space-y-2.5">
            {(stats?.recentActivity || []).slice(0, 6).map((act) => (
              <div
                key={itemId(act) || `${act.title}-${act.created_at}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{act.title}</div>
                  <div className="truncate text-xs text-slate-500">{act.description}</div>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(act.created_at)}</span>
              </div>
            ))}
            {(stats?.recentActivity || []).length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500">No recent activity logged.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

