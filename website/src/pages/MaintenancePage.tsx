import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle, Trash2 } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge, formatDateTime } from '../components/ui';
import type { Machine, MaintenanceOrder } from '../types/erp';

export function MaintenancePage() {
  const { toast } = useApp();
  const [tickets, setTickets] = useState<MaintenanceOrder[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [machineId, setMachineId] = useState('');
  const [type, setType] = useState<'PREVENTIVE' | 'CORRECTIVE' | 'BREAKDOWN'>('PREVENTIVE');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [issue, setIssue] = useState('');
  const [team, setTeam] = useState('Maintenance Team');

  const [completing, setCompleting] = useState<MaintenanceOrder | null>(null);
  const [rootCause, setRootCause] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [partsUsed, setPartsUsed] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [tks, mchs] = await Promise.all([
        api.getCollection<MaintenanceOrder>('maintenance_orders', { limit: 150 }).catch(() => []),
        api.listMachines({ limit: 100 }).catch(() => []),
      ]);
      setTickets(tks);
      setMachines(mchs);
      if (mchs.length && !machineId) setMachineId(itemId(mchs[0]));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const mch = machines.find((m) => itemId(m) === machineId);
    try {
      await api.createCollectionItem('maintenance_orders', {
        id: uid('mnt'),
        order_number: `MNT-${Date.now().toString().slice(-6)}`,
        machine_id: machineId,
        machine_name: mch?.name || 'Machine',
        type,
        priority,
        status: 'OPEN',
        issue,
        assigned_team: team,
        created_at: Date.now(),
      });
      if (type === 'BREAKDOWN' && machineId) {
        await api.updateMachineStatus(machineId, 'BREAKDOWN', issue);
      }
      toast('Maintenance ticket created', 'success');
      setCreateOpen(false);
      setIssue('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completing) return;
    try {
      await api.updateCollectionItem('maintenance_orders', itemId(completing), {
        status: 'COMPLETED',
        root_cause: rootCause,
        action_taken: actionTaken,
        parts_used: partsUsed,
        completed_at: Date.now(),
      });
      if (completing.machine_id) {
        await api.updateMachineStatus(completing.machine_id, 'RUNNING');
      }
      toast('Ticket completed & machine restored to RUNNING', 'success');
      setCompleting(null);
      setRootCause('');
      setActionTaken('');
      setPartsUsed('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (t: MaintenanceOrder) => {
    if (!confirm(`Delete ticket ${t.order_number}?`)) return;
    try {
      await api.deleteCollectionItem('maintenance_orders', itemId(t));
      toast('Ticket deleted', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filtered = tickets.filter((t) => {
    if (filter !== 'ALL' && t.status !== filter && t.type !== filter) return false;
    if (search && !`${t.order_number} ${t.machine_name || ''} ${t.issue}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Maintenance Orders"
        subtitle="Preventive schedules, breakdown tickets, and repair resolutions"
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Ticket
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Total Tickets" value={tickets.length} tone="blue" />
        <KpiCard label="Open" value={tickets.filter((t) => t.status !== 'COMPLETED').length} tone="amber" />
        <KpiCard label="Breakdowns" value={tickets.filter((t) => t.type === 'BREAKDOWN').length} tone="rose" />
        <KpiCard label="Completed" value={tickets.filter((t) => t.status === 'COMPLETED').length} tone="emerald" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'OPEN', 'BREAKDOWN', 'PREVENTIVE', 'COMPLETED'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filter === f
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ticket, machine, or issue..."
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No maintenance tickets" />
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <div
              key={itemId(t)}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{t.order_number}</span>
                  <span className="text-sm font-medium text-blue-600">{t.machine_name || t.machine_id}</span>
                  <StatusBadge status={t.type} />
                  <StatusBadge status={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{t.issue}</p>
                {t.action_taken && (
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                    Resolution: {t.action_taken} {t.parts_used ? `• Parts: ${t.parts_used}` : ''}
                  </p>
                )}
                <div className="mt-1 text-xs text-slate-400">
                  Team: {t.assigned_team || 'Maintenance'} • {formatDateTime(t.created_at)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {t.status !== 'COMPLETED' && (
                  <button
                    onClick={() => setCompleting(t)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Complete
                  </button>
                )}
                <button
                  onClick={() => handleDelete(t)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} title="New Maintenance Ticket" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Machine</label>
            <select
              required
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {machines.map((m) => (
                <option key={itemId(m)} value={itemId(m)}>
                  {m.code} — {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="PREVENTIVE">PREVENTIVE</option>
                <option value="CORRECTIVE">CORRECTIVE</option>
                <option value="BREAKDOWN">BREAKDOWN</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Assigned Team</label>
            <input
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Issue</label>
            <textarea
              required
              rows={3}
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Create Ticket
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(completing)}
        title={`Complete Maintenance — ${completing?.order_number || ''}`}
        onClose={() => setCompleting(null)}
      >
        <form onSubmit={handleComplete} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Root Cause</label>
            <input
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Action Taken</label>
            <textarea
              required
              rows={3}
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Parts Used (Optional)</label>
            <input
              value={partsUsed}
              onChange={(e) => setPartsUsed(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
            Complete & Restore Machine
          </button>
        </form>
      </Modal>
    </div>
  );
}

