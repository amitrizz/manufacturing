import React, { useEffect, useState } from 'react';
import { Play, Plus, Trash2, ClipboardCheck } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, SearchFilterBar, StatusBadge, formatDate } from '../components/ui';
import type { Bom, BomItem, Machine, Material, Product, ProductionOrder, ProductionPlan, StaffMember } from '../types/erp';

export function ProductionPage() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<'orders' | 'plans' | 'floor'>('orders');
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [plans, setPlans] = useState<ProductionPlan[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [bomItems, setBomItems] = useState<BomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Create Order Modal
  const [orderModal, setOrderModal] = useState(false);
  const [orderProductId, setOrderProductId] = useState('');
  const [orderTarget, setOrderTarget] = useState('100');
  const [orderPriority, setOrderPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');

  // Create Plan Modal
  const [planModal, setPlanModal] = useState(false);
  const [planProductId, setPlanProductId] = useState('');
  const [planTarget, setPlanTarget] = useState('500');
  const [planNotes, setPlanNotes] = useState('');

  // Quick Add Product Modal (when products list is empty)
  const [quickProdModal, setQuickProdModal] = useState(false);
  const [qpCode, setQpCode] = useState('');
  const [qpName, setQpName] = useState('');
  const [qpUnit, setQpUnit] = useState('pcs');

  // Record Output Modal
  const [recordOrder, setRecordOrder] = useState<ProductionOrder | null>(null);
  const [recordMachineId, setRecordMachineId] = useState('');
  const [recordShift, setRecordShift] = useState('Morning');
  const [recordOperator, setRecordOperator] = useState('');
  const [goodQty, setGoodQty] = useState('');
  const [rejectedQty, setRejectedQty] = useState('0');

  const load = async () => {
    setLoading(true);
    try {
      const [ord, pln, prd, mch, stf, mat, bm, bmi] = await Promise.all([
        api.listProductionOrders({ limit: 150 }).catch(() => []),
        api.getCollection<ProductionPlan>('production_plans', { limit: 100 }).catch(() => []),
        api.getCollection<Product>('products', { limit: 100 }).catch(() => []),
        api.listMachines({ limit: 100 }).catch(() => []),
        api.getCollection<StaffMember>('staff', { limit: 200 }).catch(() => []),
        api.getCollection<Material>('materials', { limit: 200 }).catch(() => []),
        api.getCollection<Bom>('bom', { limit: 100 }).catch(() => []),
        api.getCollection<BomItem>('bom_items', { limit: 300 }).catch(() => []),
      ]);
      setOrders(ord);
      setPlans(pln);
      setProducts(prd);
      setMachines(mch);
      setStaff(stf);
      setMaterials(mat);
      setBoms(bm);
      setBomItems(bmi);
      if (prd.length && !orderProductId) {
        const pid = itemId(prd[0]);
        setOrderProductId(pid);
        setPlanProductId(pid);
      }
      if (mch.length && !recordMachineId) {
        setRecordMachineId(itemId(mch[0]));
        setRecordOperator(mch[0].current_operator || stf[0]?.name || user?.name || '');
      } else if (stf.length && !recordOperator) {
        setRecordOperator(stf[0].name);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleQuickCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const newId = uid('prd');
    try {
      await api.createCollectionItem('products', {
        id: newId,
        code: qpCode || `PRD-${Date.now().toString().slice(-4)}`,
        name: qpName,
        unit: qpUnit || 'pcs',
        created_at: Date.now(),
      });
      toast('Product created & selected', 'success');
      setQuickProdModal(false);
      setQpCode('');
      setQpName('');
      await load();
      setOrderProductId(newId);
      setPlanProductId(newId);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const productMap = Object.fromEntries(products.map((p) => [itemId(p), p]));

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = productMap[orderProductId];
    try {
      await api.createCollectionItem('production_orders', {
        id: uid('po'),
        order_number: `WO-${Date.now().toString().slice(-6)}`,
        product_id: orderProductId,
        product_name: prod?.name || 'Product',
        target_quantity: Number(orderTarget) || 1,
        produced_quantity: 0,
        rejected_quantity: 0,
        status: 'PENDING',
        priority: orderPriority,
        qc_status: 'PENDING',
        created_at: Date.now(),
      });
      toast('Work Order created (QC Pending)', 'success');
      setOrderModal(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleStartOrder = async (order: ProductionOrder) => {
    if (order.qc_status && order.qc_status !== 'PASSED' && order.qc_status !== 'WAIVED') {
      toast('Pre-Production QC must be PASSED before starting production', 'error');
      return;
    }
    try {
      await api.startProductionOrder(itemId(order));
      toast(`Order ${order.order_number} started`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDeleteOrder = async (order: ProductionOrder) => {
    if (!confirm(`Delete order ${order.order_number}?`)) return;
    try {
      await api.deleteCollectionItem('production_orders', itemId(order));
      toast('Order deleted', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = productMap[planProductId];
    try {
      await api.createCollectionItem('production_plans', {
        id: uid('plan'),
        plan_number: `PLN-${Date.now().toString().slice(-6)}`,
        product_id: planProductId,
        product_name: prod?.name || 'Product',
        target_quantity: Number(planTarget) || 1,
        status: 'APPROVED',
        notes: planNotes,
        created_at: Date.now(),
      });
      toast('Production plan created', 'success');
      setPlanModal(false);
      setPlanNotes('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleConvertPlanToOrder = async (plan: ProductionPlan) => {
    try {
      await api.createCollectionItem('production_orders', {
        id: uid('po'),
        order_number: `WO-${Date.now().toString().slice(-6)}`,
        product_id: plan.product_id,
        product_name: plan.product_name || productMap[plan.product_id]?.name,
        plan_id: itemId(plan),
        target_quantity: plan.target_quantity,
        produced_quantity: 0,
        rejected_quantity: 0,
        status: 'PENDING',
        priority: plan.priority || 'MEDIUM',
        qc_status: 'PENDING',
        created_at: Date.now(),
      });
      toast('Work Order created from plan', 'success');
      setTab('orders');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleRecordOutput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordOrder) return;
    const good = Number(goodQty) || 0;
    const rej = Number(rejectedQty) || 0;
    const totalUsed = good + rej;
    if (totalUsed <= 0) {
      toast('Enter a positive quantity', 'error');
      return;
    }

    try {
      // 1. BOM Stock Deduction check & update
      const activeBom = boms.find((b) => b.product_id === recordOrder.product_id && b.is_active !== false);
      if (activeBom) {
        const lines = bomItems.filter((i) => i.bom_id === itemId(activeBom));
        for (const line of lines) {
          const mat = materials.find((m) => itemId(m) === line.material_id);
          if (mat) {
            const needed = (line.quantity_per_unit || 0) * totalUsed;
            const nextStock = Math.max(0, (mat.current_stock || 0) - needed);
            await api.updateCollectionItem('materials', itemId(mat), {
              current_stock: nextStock,
              updated_at: Date.now(),
            });
          }
        }
      }

      // 2. Create production_entries record
      const mch = machines.find((m) => itemId(m) === recordMachineId);
      const shiftOp =
        recordShift === 'Morning'
          ? mch?.shift_morning_operator
          : recordShift === 'Evening'
          ? mch?.shift_evening_operator
          : mch?.shift_night_operator;
      const activeOperator = shiftOp || mch?.current_operator || user?.name || 'Operator';
      await api.createCollectionItem('production_entries', {
        id: uid('pe'),
        production_order_id: itemId(recordOrder),
        machine_id: recordMachineId || undefined,
        machine_name: mch?.name,
        shift: recordShift,
        operator: activeOperator,
        good_quantity: good,
        rejected_quantity: rej,
        entry_timestamp: Date.now(),
        created_at: Date.now(),
      });

      // 3. Update production order progress & auto-complete
      const nextProduced = (recordOrder.produced_quantity || 0) + good;
      const nextRejected = (recordOrder.rejected_quantity || 0) + rej;
      const nextStatus = nextProduced >= recordOrder.target_quantity ? 'COMPLETED' : 'IN_PROGRESS';
      await api.updateCollectionItem('production_orders', itemId(recordOrder), {
        produced_quantity: nextProduced,
        rejected_quantity: nextRejected,
        status: nextStatus,
        updated_at: Date.now(),
      });

      // 4. Update Finished Goods
      const fgList = await api.getCollection<any>('finished_goods', { limit: 100 });
      const existingFg = fgList.find((fg) => fg.product_id === recordOrder.product_id);
      if (existingFg) {
        await api.updateCollectionItem('finished_goods', itemId(existingFg), {
          available_quantity: (existingFg.available_quantity || 0) + good,
          produced_quantity: (existingFg.produced_quantity || 0) + good,
          rejected_quantity: (existingFg.rejected_quantity || 0) + rej,
          updated_at: Date.now(),
        });
      }

      // 5. Log activity
      await api.createCollectionItem('activity_history', {
        id: uid('act'),
        event_type: 'PRODUCTION_RECORDED',
        title: `Output logged for ${recordOrder.order_number}`,
        description: `Good: ${good}, Rejected: ${rej} (${recordShift} shift)`,
        created_at: Date.now(),
      });

      toast('Output recorded & inventory updated', 'success');
      setRecordOrder(null);
      setGoodQty('');
      setRejectedQty('0');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (search && !`${o.order_number} ${o.product_name || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredPlans = plans.filter((p) => {
    if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
    if (search && !`${p.plan_number} ${p.product_name || ''} ${p.notes || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const filteredFloorMachines = machines.filter((m) => {
    if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
    if (search && !`${m.code} ${m.name} ${m.current_operator || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const activeFilterOptions =
    tab === 'orders'
      ? [
          { value: 'ALL', label: 'All Orders' },
          { value: 'PENDING', label: 'Pending' },
          { value: 'IN_PROGRESS', label: 'In Progress' },
          { value: 'COMPLETED', label: 'Completed' },
        ]
      : tab === 'plans'
      ? [
          { value: 'ALL', label: 'All Plans' },
          { value: 'APPROVED', label: 'Approved' },
          { value: 'DRAFT', label: 'Draft' },
          { value: 'IN_PROGRESS', label: 'In Progress' },
          { value: 'COMPLETED', label: 'Completed' },
        ]
      : [
          { value: 'ALL', label: 'All Machines' },
          { value: 'RUNNING', label: 'Running' },
          { value: 'IDLE', label: 'Idle' },
          { value: 'BREAKDOWN', label: 'Breakdown' },
          { value: 'MAINTENANCE', label: 'Maintenance' },
        ];

  return (
    <div>
      <PageHeader
        title="Production Management"
        subtitle="Work orders, master plans, and shop-floor shift output"
        actions={
          <div className="flex gap-2">
            <button
              onClick={() => setPlanModal(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Plus className="h-4 w-4" /> New Plan
            </button>
            <button
              onClick={() => setOrderModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> New Order
            </button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <KpiCard label="Total Orders" value={orders.length} tone="blue" />
        <KpiCard
          label="In Progress"
          value={orders.filter((o) => o.status === 'IN_PROGRESS').length}
          tone="emerald"
        />
        <KpiCard label="Pending QC" value={orders.filter((o) => o.qc_status === 'PENDING').length} tone="amber" />
        <KpiCard label="Plans" value={plans.length} tone="indigo" />
      </div>

      <div className="mb-3 grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex sm:w-auto dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'orders' as const, label: 'Work Orders' },
          { id: 'plans' as const, label: 'Plans' },
          { id: 'floor' as const, label: 'Floor & Shifts' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setStatusFilter('ALL');
            }}
            className={`rounded-lg px-2 py-1.5 text-xs font-semibold sm:px-4 sm:text-sm ${
              tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        placeholder={
          tab === 'orders'
            ? 'Search order or product...'
            : tab === 'plans'
            ? 'Search plan or product...'
            : 'Search machine or operator...'
        }
        filterOptions={activeFilterOptions}
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
      />

      {loading ? (
        <LoadingState />
      ) : tab === 'orders' ? (
        filteredOrders.length === 0 ? (
          <EmptyState title="No production orders found" />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="space-y-3 md:hidden">
              {filteredOrders.map((o) => {
                const pct = o.target_quantity > 0 ? Math.min(100, Math.round((o.produced_quantity / o.target_quantity) * 100)) : 0;
                const prodName = o.product_name || productMap[o.product_id]?.name || o.product_id;
                return (
                  <div
                    key={itemId(o)}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{o.order_number}</div>
                        <div className="text-sm text-slate-500">{prodName}</div>
                      </div>
                      <StatusBadge status={o.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusBadge status={o.qc_status || 'PENDING'} />
                      <StatusBadge status={o.priority} />
                    </div>
                    <div className="mt-3">
                      <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <span>Progress</span>
                        <span>{o.produced_quantity} / {o.target_quantity} ({pct}%)</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      {o.status === 'PENDING' && (
                        <button
                          onClick={() => handleStartOrder(o)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Play className="h-3.5 w-3.5" /> Start
                        </button>
                      )}
                      {o.status === 'IN_PROGRESS' && (
                        <button
                          onClick={() => setRecordOrder(o)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> Record Output
                        </button>
                      )}
                      {(o.status === 'PENDING' || o.status === 'CANCELLED') && (
                        <button
                          onClick={() => handleDeleteOrder(o)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3">Order #</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">QC</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrders.map((o) => {
                    const pct = o.target_quantity > 0 ? Math.min(100, Math.round((o.produced_quantity / o.target_quantity) * 100)) : 0;
                    const prodName = o.product_name || productMap[o.product_id]?.name || o.product_id;
                    return (
                      <tr key={itemId(o)}>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{o.order_number}</td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{prodName}</td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {o.produced_quantity} / {o.target_quantity} ({pct}%)
                          </div>
                          <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                        <td className="px-4 py-3"><StatusBadge status={o.qc_status || 'PENDING'} /></td>
                        <td className="px-4 py-3"><StatusBadge status={o.priority} /></td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {o.status === 'PENDING' && (
                              <button
                                onClick={() => handleStartOrder(o)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                              >
                                <Play className="h-3 w-3" /> Start
                              </button>
                            )}
                            {o.status === 'IN_PROGRESS' && (
                              <button
                                onClick={() => setRecordOrder(o)}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                              >
                                <ClipboardCheck className="h-3 w-3" /> Record Output
                              </button>
                            )}
                            {(o.status === 'PENDING' || o.status === 'CANCELLED') && (
                              <button
                                onClick={() => handleDeleteOrder(o)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : tab === 'plans' ? (
        filteredPlans.length === 0 ? (
          <EmptyState title="No production plans" />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredPlans.map((p) => (
              <div
                key={itemId(p)}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{p.plan_number}</div>
                    <div className="text-sm text-slate-500">{p.product_name || productMap[p.product_id]?.name}</div>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Target: {p.target_quantity} units
                </div>
                <div className="mt-1 text-xs text-slate-400">Created {formatDate(p.created_at)}</div>
                <button
                  onClick={() => handleConvertPlanToOrder(p)}
                  className="mt-4 w-full rounded-xl border border-blue-600 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                >
                  Create Work Order from Plan
                </button>
              </div>
            ))}
          </div>
        )
      ) : filteredFloorMachines.length === 0 ? (
        <EmptyState title="No machines found" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredFloorMachines.map((m) => (
            <div
              key={itemId(m)}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{m.name}</div>
                  <div className="text-xs text-slate-500">{m.code}</div>
                </div>
                <StatusBadge status={m.status} />
              </div>
              <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex justify-between">
                  <span>Morning:</span>
                  <span className="font-semibold">{m.shift_morning_operator || m.current_operator || 'Unassigned'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Evening:</span>
                  <span className="font-semibold">{m.shift_evening_operator || 'Unassigned'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Night:</span>
                  <span className="font-semibold">{m.shift_night_operator || 'Unassigned'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Work Order Modal */}
      <Modal open={orderModal} title="New Production Work Order" onClose={() => setOrderModal(false)}>
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Product</label>
            {products.length === 0 ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <span className="text-xs text-slate-500 dark:text-slate-400">No products available yet.</span>
                <button
                  type="button"
                  onClick={() => setQuickProdModal(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Product
                </button>
              </div>
            ) : (
              <select
                required
                value={orderProductId}
                onChange={(e) => setOrderProductId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {products.map((p) => (
                  <option key={itemId(p)} value={itemId(p)}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Target Qty</label>
              <input
                type="number"
                min={1}
                required
                value={orderTarget}
                onChange={(e) => setOrderTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</label>
              <select
                value={orderPriority}
                onChange={(e) => setOrderPriority(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Create Work Order
          </button>
        </form>
      </Modal>

      {/* New Plan Modal */}
      <Modal open={planModal} title="New Production Plan" onClose={() => setPlanModal(false)}>
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Product</label>
            {products.length === 0 ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <span className="text-xs text-slate-500 dark:text-slate-400">No products available yet.</span>
                <button
                  type="button"
                  onClick={() => setQuickProdModal(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Product
                </button>
              </div>
            ) : (
              <select
                required
                value={planProductId}
                onChange={(e) => setPlanProductId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {products.map((p) => (
                  <option key={itemId(p)} value={itemId(p)}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Target Quantity</label>
            <input
              type="number"
              min={1}
              required
              value={planTarget}
              onChange={(e) => setPlanTarget(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</label>
            <textarea
              rows={2}
              value={planNotes}
              onChange={(e) => setPlanNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Plan
          </button>
        </form>
      </Modal>

      {/* Record Output Modal */}
      <Modal
        open={Boolean(recordOrder)}
        title={`Record Output — ${recordOrder?.order_number || ''}`}
        onClose={() => setRecordOrder(null)}
      >
        <form onSubmit={handleRecordOutput} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Machine</label>
              <select
                value={recordMachineId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setRecordMachineId(nextId);
                  const chosen = machines.find((m) => itemId(m) === nextId);
                  if (chosen?.current_operator) setRecordOperator(chosen.current_operator);
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {machines.map((m) => (
                  <option key={itemId(m)} value={itemId(m)}>
                    {m.code} — {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Shift</label>
              <select
                value={recordShift}
                onChange={(e) => setRecordShift(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option>Morning</option>
                <option>Evening</option>
                <option>Night</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Working Staff (Assigned to Machine)
            </label>
            {(() => {
              const selMch = machines.find((m) => itemId(m) === recordMachineId);
              const shiftOp =
                recordShift === 'Morning'
                  ? selMch?.shift_morning_operator
                  : recordShift === 'Evening'
                  ? selMch?.shift_evening_operator
                  : selMch?.shift_night_operator;
              const assignedName = shiftOp || selMch?.current_operator;
              const staffInfo = assignedName
                ? staff.find((s) => s.name.toLowerCase() === assignedName.toLowerCase())
                : undefined;

              return (
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800/60">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {assignedName || 'Unassigned'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {staffInfo
                        ? `${staffInfo.employee_code} • ${staffInfo.role} • ${recordShift} Shift`
                        : selMch
                        ? `${selMch.code} — ${selMch.name} (${recordShift} Shift)`
                        : 'Select a machine'}
                    </div>
                  </div>
                  <StatusBadge status={assignedName ? 'ACTIVE' : 'IDLE'} />
                </div>
              );
            })()}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Good Qty</label>
              <input
                type="number"
                min={0}
                required
                value={goodQty}
                onChange={(e) => setGoodQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Rejected / Scrap</label>
              <input
                type="number"
                min={0}
                value={rejectedQty}
                onChange={(e) => setRejectedQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Recording output automatically deducts active BOM raw materials, increments finished goods, and completes the order at target.
          </p>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Submit Production Entry
          </button>
        </form>
      </Modal>

      {/* Quick Add Product Modal */}
      <Modal open={quickProdModal} title="Quick Add Product" onClose={() => setQuickProdModal(false)}>
        <form onSubmit={handleQuickCreateProduct} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Code</label>
              <input
                value={qpCode}
                onChange={(e) => setQpCode(e.target.value)}
                placeholder="PRD-001"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Unit *</label>
              <input
                required
                value={qpUnit}
                onChange={(e) => setQpUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Product Name *</label>
            <input
              required
              value={qpName}
              onChange={(e) => setQpName(e.target.value)}
              placeholder="e.g. Steel Bracket A1"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save & Select Product
          </button>
        </form>
      </Modal>
    </div>
  );
}

