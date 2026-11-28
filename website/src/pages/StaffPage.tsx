import React, { useEffect, useState } from 'react';
import { Plus, UserCheck, CheckSquare, Download, Trash2 } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge, downloadCsv } from '../components/ui';
import type { StaffAttendance, StaffMember } from '../types/erp';

const TODAY = new Date().toISOString().slice(0, 10);

export function StaffPage() {
  const { startStaffImpersonation, toast } = useApp();
  const [tab, setTab] = useState<'roster' | 'attendance'>('roster');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [attendance, setAttendance] = useState<StaffAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [empCode, setEmpCode] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('OPERATOR');
  const [shift, setShift] = useState('Morning');
  const [pin, setPin] = useState('1234');

  const load = async () => {
    setLoading(true);
    try {
      const [stf, att] = await Promise.all([
        api.getCollection<StaffMember>('staff', { limit: 200 }).catch(() => []),
        api.getCollection<StaffAttendance>('staff_attendance', { limit: 200 }).catch(() => []),
      ]);
      setStaff(stf);
      setAttendance(att);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('staff', {
        id: uid('stf'),
        employee_code: empCode || `EMP-${Date.now().toString().slice(-3)}`,
        name,
        role,
        shift,
        pin,
        status: 'ACTIVE',
        created_at: Date.now(),
      });
      toast('Staff member added', 'success');
      setAddOpen(false);
      setName('');
      setEmpCode('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const markStatus = async (s: StaffMember, status: StaffAttendance['status']) => {
    const existing = attendance.find((a) => a.staff_id === itemId(s) && a.date === TODAY);
    try {
      if (existing) {
        await api.updateCollectionItem('staff_attendance', itemId(existing), { status });
      } else {
        await api.createCollectionItem('staff_attendance', {
          id: uid('att'),
          staff_id: itemId(s),
          staff_name: s.name,
          date: TODAY,
          status,
          shift: s.shift || 'Morning',
          created_at: Date.now(),
        });
      }
      toast(`${s.name}: ${status}`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const markAllPresent = async () => {
    for (const s of staff) {
      const existing = attendance.find((a) => a.staff_id === itemId(s) && a.date === TODAY);
      if (!existing) {
        await api.createCollectionItem('staff_attendance', {
          id: uid('att'),
          staff_id: itemId(s),
          staff_name: s.name,
          date: TODAY,
          status: 'PRESENT',
          shift: s.shift || 'Morning',
          created_at: Date.now(),
        });
      }
    }
    toast('All unmarked staff marked PRESENT', 'success');
    load();
  };

  const handleDelete = async (s: StaffMember) => {
    if (!confirm(`Remove ${s.name}?`)) return;
    try {
      await api.deleteCollectionItem('staff', itemId(s));
      toast('Staff removed', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const todayAtt = attendance.filter((a) => a.date === TODAY);
  const presentCount = todayAtt.filter((a) => a.status === 'PRESENT').length;
  const filtered = staff.filter((s) =>
    `${s.name} ${s.employee_code} ${s.role}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Staff & Attendance"
        subtitle="Manage workforce roster, shift attendance, and role impersonation"
        actions={
          <div className="flex gap-2">
            <button
              onClick={() => downloadCsv(`attendance-${TODAY}.csv`, todayAtt)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
            <button
              onClick={() => setAddOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Add Staff
            </button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Total Workforce" value={staff.length} tone="blue" />
        <KpiCard label="Present Today" value={presentCount} tone="emerald" />
        <KpiCard label="Attendance Date" value={TODAY} tone="indigo" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              onClick={() => setTab('roster')}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                tab === 'roster' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Roster
            </button>
            <button
              onClick={() => setTab('attendance')}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                tab === 'attendance' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Daily Attendance
            </button>
          </div>
          {tab === 'attendance' && (
            <button
              onClick={markAllPresent}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <CheckSquare className="h-3.5 w-3.5" /> Mark All Present
            </button>
          )}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, code, or role..."
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No staff found" />
      ) : tab === 'roster' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((s) => (
            <div key={itemId(s)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-bold text-blue-600">{s.employee_code}</div>
                  <div className="text-base font-bold text-slate-900 dark:text-white">{s.name}</div>
                  <div className="text-xs text-slate-500">
                    {s.role} • {s.shift || 'Morning'} Shift
                  </div>
                </div>
                <StatusBadge status={s.status || 'ACTIVE'} />
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  onClick={() => startStaffImpersonation(s)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <UserCheck className="h-3.5 w-3.5" /> View as Staff
                </button>
                <button
                  onClick={() => handleDelete(s)}
                  className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.map((s) => {
              const rec = todayAtt.find((a) => a.staff_id === itemId(s));
              return (
                <div key={itemId(s)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.employee_code} • {s.role} • {s.shift || 'Morning'}</div>
                    </div>
                    <StatusBadge status={rec?.status || 'PENDING'} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => markStatus(s, st)}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          rec?.status === st
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-4 py-3">Role / Shift</th>
                  <th className="px-4 py-3">Today Status</th>
                  <th className="px-4 py-3 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => {
                  const rec = todayAtt.find((a) => a.staff_id === itemId(s));
                  return (
                    <tr key={itemId(s)}>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {s.name} <span className="text-xs text-slate-400">({s.employee_code})</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {s.role} • {s.shift || 'Morning'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={rec?.status || 'PENDING'} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          {(['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const).map((st) => (
                            <button
                              key={st}
                              onClick={() => markStatus(s, st)}
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                                rec?.status === st
                                  ? 'bg-blue-600 text-white'
                                  : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {st.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={addOpen} title="Add Staff Member" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Employee Code (EMP-010)"
              value={empCode}
              onChange={(e) => setEmpCode(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <input
              placeholder="PIN (1234)"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <input
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="OPERATOR">OPERATOR</option>
              <option value="SUPERVISOR">SUPERVISOR</option>
              <option value="QA_INSPECTOR">QA_INSPECTOR</option>
              <option value="STORE_MANAGER">STORE_MANAGER</option>
              <option value="MANAGER">MANAGER</option>
            </select>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option>Morning</option>
              <option>Evening</option>
              <option>Night</option>
            </select>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">Save Staff</button>
        </form>
      </Modal>
    </div>
  );
}

