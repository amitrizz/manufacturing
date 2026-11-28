import React, { useEffect, useMemo, useState } from 'react';
import { Plus, UserCheck, CheckSquare, Download, Trash2, Calendar } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, LoadingState, Modal, PageHeader, StatusBadge, downloadCsv } from '../components/ui';
import type { StaffAttendance, StaffMember } from '../types/erp';

const TODAY = new Date().toISOString().slice(0, 10);

function getMonthStr(offsetMonths = 0): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offsetMonths);
  return d.toISOString().slice(0, 7); // YYYY-MM
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function StaffPage() {
  const { startStaffImpersonation, toast } = useApp();
  const [tab, setTab] = useState<'roster' | 'attendance' | 'monthly'>('roster');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [attendance, setAttendance] = useState<StaffAttendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Date & Month selectors
  const [selectedDate, setSelectedDate] = useState(TODAY);
  const thisMonth = getMonthStr(0);
  const lastMonth = getMonthStr(-1);
  const [selectedMonth, setSelectedMonth] = useState(thisMonth);
  const [detailStaff, setDetailStaff] = useState<StaffMember | null>(null);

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
        api.getCollection<StaffAttendance>('staff_attendance', { limit: 500 }).catch(() => []),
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
    const existing = attendance.find((a) => a.staff_id === itemId(s) && a.date === selectedDate);
    try {
      if (existing) {
        await api.updateCollectionItem('staff_attendance', itemId(existing), { status });
      } else {
        await api.createCollectionItem('staff_attendance', {
          id: uid('att'),
          staff_id: itemId(s),
          staff_name: s.name,
          date: selectedDate,
          status,
          shift: s.shift || 'Morning',
          created_at: Date.now(),
        });
      }
      toast(`${s.name}: ${status} (${selectedDate})`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const markAllPresent = async () => {
    for (const s of staff) {
      const existing = attendance.find((a) => a.staff_id === itemId(s) && a.date === selectedDate);
      if (!existing) {
        await api.createCollectionItem('staff_attendance', {
          id: uid('att'),
          staff_id: itemId(s),
          staff_name: s.name,
          date: selectedDate,
          status: 'PRESENT',
          shift: s.shift || 'Morning',
          created_at: Date.now(),
        });
      }
    }
    toast(`All unmarked staff marked PRESENT for ${selectedDate}`, 'success');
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

  const dayAtt = attendance.filter((a) => a.date === selectedDate);
  const presentCount = dayAtt.filter((a) => a.status === 'PRESENT').length;

  const filtered = staff.filter((s) =>
    `${s.name} ${s.employee_code} ${s.role}`.toLowerCase().includes(search.toLowerCase())
  );

  // Monthly attendance aggregation per staff member
  const monthRecords = useMemo(
    () => attendance.filter((a) => (a.date || '').startsWith(selectedMonth)),
    [attendance, selectedMonth]
  );

  const monthlySummary = useMemo(() => {
    return filtered.map((s) => {
      const sid = itemId(s);
      const recs = monthRecords.filter((r) => r.staff_id === sid);
      const present = recs.filter((r) => r.status === 'PRESENT').length;
      const halfDay = recs.filter((r) => r.status === 'HALF_DAY').length;
      const absent = recs.filter((r) => r.status === 'ABSENT').length;
      const leave = recs.filter((r) => r.status === 'LEAVE').length;
      const effectiveDays = present + halfDay * 0.5;
      const totalMarked = recs.length;
      const rate = totalMarked > 0 ? Math.round((effectiveDays / totalMarked) * 100) : 0;
      return {
        staff: s,
        present,
        halfDay,
        absent,
        leave,
        effectiveDays,
        totalMarked,
        rate,
        records: recs.sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      };
    });
  }, [filtered, monthRecords]);

  const exportCurrentCsv = () => {
    if (tab === 'monthly') {
      downloadCsv(
        `attendance-summary-${selectedMonth}.csv`,
        monthlySummary.map((r) => ({
          employee_code: r.staff.employee_code,
          name: r.staff.name,
          role: r.staff.role,
          month: selectedMonth,
          present_days: r.present,
          half_days: r.halfDay,
          absent_days: r.absent,
          leave_days: r.leave,
          effective_days_worked: r.effectiveDays,
          total_marked_days: r.totalMarked,
          attendance_percent: `${r.rate}%`,
        }))
      );
    } else {
      downloadCsv(`attendance-${selectedDate}.csv`, dayAtt);
    }
  };

  const detailRow = detailStaff
    ? monthlySummary.find((m) => itemId(m.staff) === itemId(detailStaff))
    : null;

  return (
    <div>
      <PageHeader
        title="Staff & Attendance"
        subtitle="Workforce roster, daily attendance, and monthly attendance reports"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={exportCurrentCsv}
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

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {[
              { id: 'roster' as const, label: 'Roster' },
              { id: 'attendance' as const, label: 'Daily Attendance' },
              { id: 'monthly' as const, label: 'Monthly Report' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-semibold ${
                  tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'attendance' && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || TODAY)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                onClick={markAllPresent}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <CheckSquare className="h-3.5 w-3.5" /> Mark All Present
              </button>
            </div>
          )}

          {tab === 'monthly' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setSelectedMonth(thisMonth)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  selectedMonth === thisMonth
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                This Month
              </button>
              <button
                onClick={() => setSelectedMonth(lastMonth)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  selectedMonth === lastMonth
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Last Month
              </button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, code, or role..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm lg:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
      ) : tab === 'attendance' ? (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.map((s) => {
              const rec = dayAtt.find((a) => a.staff_id === itemId(s));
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
                  <th className="px-4 py-3">Status ({selectedDate})</th>
                  <th className="px-4 py-3 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((s) => {
                  const rec = dayAtt.find((a) => a.staff_id === itemId(s));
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
      ) : (
        <>
          {/* Monthly Report - Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {monthlySummary.map((row) => (
              <div
                key={itemId(row.staff)}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{row.staff.name}</div>
                    <div className="text-xs text-slate-500">
                      {row.staff.employee_code} • {row.staff.role}
                    </div>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {row.effectiveDays} days ({row.rate}%)
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-xs">
                  <div className="rounded-lg bg-emerald-50 p-1.5 dark:bg-emerald-950/40">
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">{row.present}</div>
                    <div className="text-[10px] text-slate-500">Present</div>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-1.5 dark:bg-amber-950/40">
                    <div className="font-bold text-amber-700 dark:text-amber-300">{row.halfDay}</div>
                    <div className="text-[10px] text-slate-500">Half</div>
                  </div>
                  <div className="rounded-lg bg-rose-50 p-1.5 dark:bg-rose-950/40">
                    <div className="font-bold text-rose-700 dark:text-rose-300">{row.absent}</div>
                    <div className="text-[10px] text-slate-500">Absent</div>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-1.5 dark:bg-slate-800">
                    <div className="font-bold text-slate-700 dark:text-slate-200">{row.leave}</div>
                    <div className="text-[10px] text-slate-500">Leave</div>
                  </div>
                </div>
                <button
                  onClick={() => setDetailStaff(row.staff)}
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <Calendar className="h-3.5 w-3.5" /> View Day-by-Day Log
                </button>
              </div>
            ))}
          </div>

          {/* Monthly Report - Desktop Table */}
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Staff</th>
                  <th className="px-4 py-3 text-center">Present</th>
                  <th className="px-4 py-3 text-center">Half Day</th>
                  <th className="px-4 py-3 text-center">Absent</th>
                  <th className="px-4 py-3 text-center">Leave</th>
                  <th className="px-4 py-3 text-center">Effective Days</th>
                  <th className="px-4 py-3 text-center">Attendance %</th>
                  <th className="px-4 py-3 text-right">Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlySummary.map((row) => (
                  <tr key={itemId(row.staff)}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {row.staff.name} <span className="text-xs text-slate-400">({row.staff.employee_code})</span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-600">{row.present}</td>
                    <td className="px-4 py-3 text-center font-bold text-amber-600">{row.halfDay}</td>
                    <td className="px-4 py-3 text-center font-bold text-rose-600">{row.absent}</td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-500">{row.leave}</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-600">{row.effectiveDays}</td>
                    <td className="px-4 py-3 text-center font-semibold">{row.rate}%</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setDetailStaff(row.staff)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Calendar className="h-3.5 w-3.5" /> Dates
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Day-by-Day Modal for a Staff Member */}
      <Modal
        open={Boolean(detailStaff)}
        title={`${detailStaff?.name || ''} — ${formatMonthLabel(selectedMonth)}`}
        onClose={() => setDetailStaff(null)}
      >
        {!detailRow || detailRow.records.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            No attendance marked for {formatMonthLabel(selectedMonth)}.
          </div>
        ) : (
          <div className="space-y-2">
            {detailRow.records.map((r) => (
              <div
                key={itemId(r)}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm dark:border-slate-800"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">{r.date}</span>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={addOpen} title="Add Staff Member" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Employee Code
              </label>
              <input
                placeholder="e.g. EMP-010"
                value={empCode}
                onChange={(e) => setEmpCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Login PIN
              </label>
              <input
                placeholder="e.g. 1234"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Full Name *
            </label>
            <input
              required
              placeholder="Enter staff full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="OPERATOR">Operator</option>
                <option value="SUPERVISOR">Supervisor</option>
                <option value="QA_INSPECTOR">QA Inspector</option>
                <option value="STORE_MANAGER">Store Manager</option>
                <option value="MANAGER">Manager</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Shift
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Morning">Morning</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
              </select>
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Staff Member
          </button>
        </form>
      </Modal>
    </div>
  );
}
