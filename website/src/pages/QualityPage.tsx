import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, CheckCircle } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge, formatDateTime } from '../components/ui';
import type { ProductionOrder, QualityInspection, ReworkOrder } from '../types/erp';

const QC_CHECKLIST = [
  'Raw material grade & spec verified',
  'First-article dimensional tolerance checked',
  'Tooling & machine calibration confirmed',
  'Safety guards & SOP compliance active',
  'Batch traceability label attached',
];

export function QualityPage() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<'waiting' | 'history' | 'rework'>('waiting');
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [inspections, setInspections] = useState<QualityInspection[]>([]);
  const [reworks, setReworks] = useState<ReworkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [inspectOrder, setInspectOrder] = useState<ProductionOrder | null>(null);
  const [checks, setChecks] = useState<boolean[]>(QC_CHECKLIST.map(() => true));
  const [qcNotes, setQcNotes] = useState('');

  const [defectOpen, setDefectOpen] = useState(false);
  const [defectOrderId, setDefectOrderId] = useState('');
  const [defectQty, setDefectQty] = useState('1');
  const [defectReason, setDefectReason] = useState('Tolerance Deviation');

  const load = async () => {
    setLoading(true);
    try {
      const [ord, ins, rwk] = await Promise.all([
        api.listProductionOrders({ limit: 150 }).catch(() => []),
        api.getCollection<QualityInspection>('quality_inspections', { limit: 150 }).catch(() => []),
        api.getCollection<ReworkOrder>('rework_orders', { limit: 150 }).catch(() => []),
      ]);
      setOrders(ord);
      setInspections(ins);
      setReworks(rwk);
      if (ord.length && !defectOrderId) setDefectOrderId(itemId(ord[0]));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitQc = async (passed: boolean) => {
    if (!inspectOrder) return;
    try {
      await api.updateCollectionItem('production_orders', itemId(inspectOrder), {
        qc_status: passed ? 'PASSED' : 'FAILED',
        qc_inspector: user?.name || 'QA Inspector',
        qc_notes: qcNotes || `${checks.filter(Boolean).length}/${QC_CHECKLIST.length} checks passed`,
        qc_inspected_at: Date.now(),
      });
      await api.createCollectionItem('quality_inspections', {
        id: uid('qc'),
        batch_number: `PRE-QC-${inspectOrder.order_number}`,
        production_order_id: itemId(inspectOrder),
        product_name: inspectOrder.product_name,
        inspector: user?.name || 'QA Inspector',
        overall_result: passed ? 'PASS' : 'FAIL',
        rejection_action: passed ? undefined : 'HOLD',
        notes: qcNotes,
        inspected_at: Date.now(),
        created_at: Date.now(),
      });
      toast(`Order ${inspectOrder.order_number} ${passed ? 'PASSED' : 'REJECTED'}`, passed ? 'success' : 'error');
      setInspectOrder(null);
      setQcNotes('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleLogDefect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('rework_orders', {
        id: uid('rwk'),
        rework_number: `RWK-${Date.now().toString().slice(-6)}`,
        production_order_id: defectOrderId,
        quantity: Number(defectQty) || 1,
        reason: defectReason,
        status: 'OPEN',
        created_at: Date.now(),
      });
      toast('Rework ticket logged', 'success');
      setDefectOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const completeRework = async (rwk: ReworkOrder) => {
    try {
      await api.updateCollectionItem('rework_orders', itemId(rwk), {
        status: 'COMPLETED',
        completed_at: Date.now(),
      });
      toast(`Rework ${rwk.rework_number} completed`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const waitingOrders = orders.filter((o) => !o.qc_status || o.qc_status === 'PENDING');
  const passRate = inspections.length
    ? Math.round((inspections.filter((i) => i.overall_result === 'PASS').length / inspections.length) * 100)
    : 100;

  return (
    <div>
      <PageHeader
        title="Quality Assurance & Rework"
        subtitle="Pre-production checklists, batch inspections, and defect rework tracking"
        actions={
          <button
            onClick={() => setDefectOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" /> Log Defect / Rework
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard label="Waiting for QC" value={waitingOrders.length} tone="amber" />
        <KpiCard label="Pass Rate" value={`${passRate}%`} sub={`${inspections.length} total inspections`} tone="emerald" />
        <KpiCard label="Open Rework" value={reworks.filter((r) => r.status !== 'COMPLETED').length} tone="rose" />
      </div>

      <div className="mb-4 grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex sm:w-auto dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'waiting' as const, label: `Waiting (${waitingOrders.length})` },
          { id: 'history' as const, label: `Inspections (${inspections.length})` },
          { id: 'rework' as const, label: `Rework (${reworks.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold sm:px-4 sm:text-sm ${
              tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState />
      ) : tab === 'waiting' ? (
        waitingOrders.length === 0 ? (
          <EmptyState title="All orders have completed QC" />
        ) : (
          <div className="space-y-3">
            {waitingOrders.map((o) => (
              <div
                key={itemId(o)}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{o.order_number}</div>
                  <div className="text-sm text-slate-500">
                    {o.product_name || o.product_id} • Target Qty: {o.target_quantity}
                  </div>
                </div>
                <button
                  onClick={() => setInspectOrder(o)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <ShieldCheck className="h-4 w-4" /> Inspect Order
                </button>
              </div>
            ))}
          </div>
        )
      ) : tab === 'history' ? (
        inspections.length === 0 ? (
          <EmptyState title="No inspection records yet" />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {inspections.map((i) => (
                <div
                  key={itemId(i)}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-900 dark:text-white">{i.batch_number}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        Inspector: {i.inspector}
                      </div>
                    </div>
                    <StatusBadge status={i.overall_result} />
                  </div>
                  {i.notes && <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">{i.notes}</div>}
                  <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800">
                    {formatDateTime(i.inspected_at || i.created_at)}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Inspector</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inspections.map((i) => (
                    <tr key={itemId(i)}>
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{i.batch_number}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{i.inspector}</td>
                      <td className="px-4 py-3"><StatusBadge status={i.overall_result} /></td>
                      <td className="px-4 py-3 text-slate-500">{i.notes || '—'}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(i.inspected_at || i.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : reworks.length === 0 ? (
        <EmptyState title="No rework orders" />
      ) : (
        <div className="space-y-3">
          {reworks.map((r) => (
            <div
              key={itemId(r)}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{r.rework_number}</span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {r.reason} • Qty: {r.quantity}
                </div>
              </div>
              {r.status !== 'COMPLETED' && (
                <button
                  onClick={() => completeRework(r)}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle className="h-3.5 w-3.5" /> Complete Rework
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(inspectOrder)}
        title={`Pre-Production QC — ${inspectOrder?.order_number || ''}`}
        onClose={() => setInspectOrder(null)}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {QC_CHECKLIST.map((item, idx) => (
              <label key={item} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5 text-sm dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={checks[idx]}
                  onChange={(e) => setChecks((prev) => prev.map((v, i) => (i === idx ? e.target.checked : v)))}
                />
                <span className="text-slate-700 dark:text-slate-200">{item}</span>
              </label>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Inspector Notes</label>
            <textarea
              rows={2}
              value={qcNotes}
              onChange={(e) => setQcNotes(e.target.value)}
              placeholder="Enter inspection remarks..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => submitQc(false)}
              className="rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
            >
              Reject (Hold)
            </button>
            <button
              onClick={() => submitQc(true)}
              className="rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
            >
              Approve QC
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={defectOpen} title="Log Defect & Rework" onClose={() => setDefectOpen(false)}>
        <form onSubmit={handleLogDefect} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Work Order</label>
            <select
              value={defectOrderId}
              onChange={(e) => setDefectOrderId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {orders.map((o) => (
                <option key={itemId(o)} value={itemId(o)}>
                  {o.order_number} — {o.product_name || o.product_id}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={defectQty}
                onChange={(e) => setDefectQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Defect Category</label>
              <select
                value={defectReason}
                onChange={(e) => setDefectReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option>Tolerance Deviation</option>
                <option>Surface Scratch</option>
                <option>Assembly Flaw</option>
                <option>Material Defect</option>
              </select>
            </div>
          </div>
          <button className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-bold text-white hover:bg-amber-700">
            Create Rework Ticket
          </button>
        </form>
      </Modal>
    </div>
  );
}

