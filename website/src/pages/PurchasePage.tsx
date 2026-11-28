import React, { useEffect, useState } from 'react';
import { Plus, Trash2, PackagePlus } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge, formatDate } from '../components/ui';
import type { GrnReceipt, Material, PurchaseOrder, PurchaseRequest, Supplier } from '../types/erp';

export function PurchasePage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<'orders' | 'requests' | 'grn' | 'suppliers'>('orders');
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [grns, setGrns] = useState<GrnReceipt[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  const [poOpen, setPoOpen] = useState(false);
  const [poSupplier, setPoSupplier] = useState('');
  const [poMatId, setPoMatId] = useState('');
  const [poQty, setPoQty] = useState('100');

  const [supOpen, setSupOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');

  const [grnOpen, setGrnOpen] = useState(false);
  const [grnMatId, setGrnMatId] = useState('');
  const [grnQty, setGrnQty] = useState('50');
  const [grnSupplier, setGrnSupplier] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [pos, prs, grnList, sups, mats] = await Promise.all([
        api.getCollection<PurchaseOrder>('purchase_orders', { limit: 100 }).catch(() => []),
        api.getCollection<PurchaseRequest>('purchase_requests', { limit: 100 }).catch(() => []),
        api.listGrnReceipts().catch(() => []),
        api.getCollection<Supplier>('suppliers', { limit: 100 }).catch(() => []),
        api.getCollection<Material>('materials', { limit: 200 }).catch(() => []),
      ]);
      setOrders(pos);
      setRequests(prs);
      setGrns(grnList);
      setSuppliers(sups);
      setMaterials(mats);
      if (mats.length) {
        if (!poMatId) setPoMatId(itemId(mats[0]));
        if (!grnMatId) setGrnMatId(itemId(mats[0]));
      }
      if (sups.length && !poSupplier) {
        setPoSupplier(sups[0].name);
        setGrnSupplier(sups[0].name);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const mat = materials.find((m) => itemId(m) === poMatId);
    try {
      await api.createCollectionItem('purchase_orders', {
        id: uid('po'),
        po_number: `PO-${Date.now().toString().slice(-6)}`,
        supplier_name: poSupplier || 'Direct Vendor',
        status: 'ISSUED',
        items: [{ material_id: poMatId, material_name: mat?.name, quantity: Number(poQty) || 1 }],
        created_at: Date.now(),
      });
      toast('Purchase Order created', 'success');
      setPoOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleReceiveGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    const mat = materials.find((m) => itemId(m) === grnMatId);
    try {
      await api.receiveGrn({
        supplier_name: grnSupplier || 'Direct Supplier',
        items: [{ material_id: grnMatId, material_name: mat?.name, quantity: Number(grnQty) || 1 }],
      });
      toast('GRN received & material stock incremented', 'success');
      setGrnOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDeleteGrn = async (g: GrnReceipt) => {
    if (!confirm(`Reverse & delete GRN ${g.grn_number}?`)) return;
    try {
      await api.deleteGrn(itemId(g));
      toast('GRN reversed and stock adjusted', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('suppliers', {
        id: uid('sup'),
        name: supName,
        phone: supPhone,
        email: supEmail,
        created_at: Date.now(),
      });
      toast('Supplier added', 'success');
      setSupOpen(false);
      setSupName('');
      setSupPhone('');
      setSupEmail('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Purchase, GRN & Suppliers"
        subtitle="Procurement orders, inward goods receipts, and vendor directory"
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setGrnOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <PackagePlus className="h-4 w-4" /> Receive GRN
            </button>
            <button
              onClick={() => setPoOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> New PO
            </button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Purchase Orders" value={orders.length} tone="blue" />
        <KpiCard label="Requests" value={requests.length} tone="amber" />
        <KpiCard label="GRN Receipts" value={grns.length} tone="emerald" />
        <KpiCard label="Suppliers" value={suppliers.length} tone="indigo" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {[
            { id: 'orders' as const, label: 'Orders' },
            { id: 'requests' as const, label: 'Requests' },
            { id: 'grn' as const, label: 'GRN' },
            { id: 'suppliers' as const, label: 'Suppliers' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'suppliers' && (
          <button
            onClick={() => setSupOpen(true)}
            className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Add Supplier
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : tab === 'orders' ? (
        orders.length === 0 ? (
          <EmptyState title="No purchase orders" />
        ) : (
          <div className="space-y-3">
            {orders.map((po) => (
              <div
                key={itemId(po)}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{po.po_number}</div>
                  <div className="text-xs text-slate-500">
                    Vendor: {po.supplier_name} • {formatDate(po.created_at)}
                  </div>
                </div>
                <StatusBadge status={po.status} />
              </div>
            ))}
          </div>
        )
      ) : tab === 'requests' ? (
        requests.length === 0 ? (
          <EmptyState title="No purchase requests" />
        ) : (
          <div className="space-y-3">
            {requests.map((pr) => (
              <div
                key={itemId(pr)}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{pr.pr_number}</div>
                  <div className="text-xs text-slate-500">
                    {pr.material_name} • Qty: {pr.quantity} {pr.unit || ''}
                  </div>
                </div>
                <StatusBadge status={pr.status} />
              </div>
            ))}
          </div>
        )
      ) : tab === 'grn' ? (
        grns.length === 0 ? (
          <EmptyState title="No GRN receipts" />
        ) : (
          <div className="space-y-3">
            {grns.map((g) => (
              <div
                key={itemId(g)}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{g.grn_number}</div>
                  <div className="text-xs text-slate-500">
                    {g.supplier_name || 'Vendor'} • {formatDate(g.received_date || g.created_at)}
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteGrn(g)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Reverse
                </button>
              </div>
            ))}
          </div>
        )
      ) : suppliers.length === 0 ? (
        <EmptyState title="No suppliers" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <div key={itemId(s)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
              <div className="mt-1 text-xs text-slate-500">{s.phone || '—'} • {s.email || '—'}</div>
            </div>
          ))}
        </div>
      )}

      <Modal open={poOpen} title="New Purchase Order" onClose={() => setPoOpen(false)}>
        <form onSubmit={handleCreatePo} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Supplier Name</label>
            <input
              required
              value={poSupplier}
              onChange={(e) => setPoSupplier(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Material</label>
              <select
                value={poMatId}
                onChange={(e) => setPoMatId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {materials.map((m) => (
                  <option key={itemId(m)} value={itemId(m)}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Qty</label>
              <input
                type="number"
                min={1}
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">Create PO</button>
        </form>
      </Modal>

      <Modal open={grnOpen} title="Receive Inward GRN" onClose={() => setGrnOpen(false)}>
        <form onSubmit={handleReceiveGrn} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Supplier</label>
            <input
              required
              value={grnSupplier}
              onChange={(e) => setGrnSupplier(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Material</label>
              <select
                value={grnMatId}
                onChange={(e) => setGrnMatId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {materials.map((m) => (
                  <option key={itemId(m)} value={itemId(m)}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Received Qty</label>
              <input
                type="number"
                min={1}
                value={grnQty}
                onChange={(e) => setGrnQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <button className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white">
            Receive & Add to Stock
          </button>
        </form>
      </Modal>

      <Modal open={supOpen} title="Add Supplier" onClose={() => setSupOpen(false)}>
        <form onSubmit={handleAddSupplier} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Supplier Name *</label>
            <input
              required
              placeholder="e.g. Bharat Steel Works"
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Phone Number</label>
            <input
              placeholder="e.g. +91 98765 43210"
              value={supPhone}
              onChange={(e) => setSupPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Email Address</label>
            <input
              type="email"
              placeholder="e.g. vendor@company.com"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Save Supplier</button>
        </form>
      </Modal>
    </div>
  );
}

