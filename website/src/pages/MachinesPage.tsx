import React, { useEffect, useState } from 'react';
import { Plus, AlertOctagon, Trash2, Edit2 } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge } from '../components/ui';
import type { Machine, StaffMember } from '../types/erp';

export function MachinesPage() {
  const { toast } = useApp();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Machine | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState('CNC');
  const [operator, setOperator] = useState('');

  const [breakdownMachine, setBreakdownMachine] = useState<Machine | null>(null);
  const [issue, setIssue] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [mch, stf] = await Promise.all([
        api.listMachines({ limit: 150 }).catch(() => []),
        api.getCollection<StaffMember>('staff', { limit: 200 }).catch(() => []),
      ]);
      setMachines(mch);
      setStaff(stf);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setCode(`MCH-${Date.now().toString().slice(-3)}`);
    setName('');
    setType('CNC');
    setOperator('');
    setFormOpen(true);
  };

  const openEdit = (m: Machine) => {
    setEditing(m);
    setCode(m.code);
    setName(m.name);
    setType(m.type || 'CNC');
    setOperator(m.current_operator || '');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.updateCollectionItem('machines', itemId(editing), {
          code,
          name,
          type,
          current_operator: operator,
          updated_at: Date.now(),
        });
        toast('Machine updated', 'success');
      } else {
        await api.createCollectionItem('machines', {
          id: uid('mch'),
          code,
          name,
          type,
          status: 'IDLE',
          current_operator: operator,
          created_at: Date.now(),
        });
        toast('Machine added', 'success');
      }
      setFormOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const changeStatus = async (m: Machine, status: string) => {
    try {
      await api.updateMachineStatus(itemId(m), status);
      toast(`${m.name} marked ${status}`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleReportBreakdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakdownMachine) return;
    try {
      await api.updateMachineStatus(itemId(breakdownMachine), 'BREAKDOWN', issue);
      await api.createCollectionItem('maintenance_orders', {
        id: uid('mnt'),
        order_number: `MNT-${Date.now().toString().slice(-6)}`,
        machine_id: itemId(breakdownMachine),
        machine_name: breakdownMachine.name,
        type: 'BREAKDOWN',
        priority: 'CRITICAL',
        status: 'OPEN',
        issue,
        created_at: Date.now(),
      });
      await api.createCollectionItem('notifications', {
        id: uid('ntf'),
        title: `Breakdown: ${breakdownMachine.name}`,
        message: issue,
        severity: 'CRITICAL',
        is_read: false,
        created_at: Date.now(),
      });
      toast('Breakdown reported & maintenance ticket created', 'info');
      setBreakdownMachine(null);
      setIssue('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (m: Machine) => {
    if (!confirm(`Delete machine ${m.name}?`)) return;
    try {
      await api.deleteCollectionItem('machines', itemId(m));
      toast('Machine removed', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filtered = machines.filter((m) => {
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    if (search && !`${m.code} ${m.name} ${m.current_operator || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Machines Fleet"
        subtitle="Monitor machine states, assign operators, and log breakdowns"
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Machine
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Total Machines" value={machines.length} tone="blue" />
        <KpiCard label="Running" value={machines.filter((m) => m.status === 'RUNNING').length} tone="emerald" />
        <KpiCard label="Idle" value={machines.filter((m) => m.status === 'IDLE').length} tone="slate" />
        <KpiCard label="Breakdown" value={machines.filter((m) => m.status === 'BREAKDOWN').length} tone="rose" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'RUNNING', 'IDLE', 'BREAKDOWN', 'MAINTENANCE'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                statusFilter === s
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search machine or operator..."
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No machines found" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <div
              key={itemId(m)}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase text-blue-600">{m.code}</div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{m.name}</h3>
                    <div className="text-xs text-slate-500">
                      {m.type || 'Workstation'} • Operator: {m.current_operator || 'Unassigned'}
                    </div>
                  </div>
                  <StatusBadge status={m.status} />
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(['RUNNING', 'IDLE', 'MAINTENANCE'] as const).map((st) => (
                    <button
                      key={st}
                      disabled={m.status === st}
                      onClick={() => changeStatus(m, st)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        m.status === st
                          ? 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                          : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  onClick={() => setBreakdownMachine(m)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                >
                  <AlertOctagon className="h-3.5 w-3.5" /> Report Breakdown
                </button>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(m)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(m)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={formOpen} title={editing ? 'Edit Machine' : 'Add Machine'} onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Type</label>
              <input
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Machine Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Operator</label>
            <select
              value={operator}
              onChange={(e) => setOperator(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Unassigned</option>
              {staff.map((s) => (
                <option key={itemId(s)} value={s.name}>
                  {s.name} ({s.employee_code})
                </option>
              ))}
            </select>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Machine
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(breakdownMachine)}
        title={`Report Breakdown — ${breakdownMachine?.name || ''}`}
        onClose={() => setBreakdownMachine(null)}
      >
        <form onSubmit={handleReportBreakdown} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Fault Description</label>
            <textarea
              required
              rows={3}
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              placeholder="Describe the mechanical or electrical failure..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white hover:bg-rose-700">
            Log Critical Breakdown
          </button>
        </form>
      </Modal>
    </div>
  );
}

