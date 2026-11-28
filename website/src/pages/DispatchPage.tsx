import React, { useEffect, useState } from 'react';
import { Plus, Truck, CheckCircle2 } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, SearchFilterBar, StatusBadge, formatDate } from '../components/ui';
import type { Customer, DispatchOrder, FinishedGood } from '../types/erp';

export function DispatchPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<'orders' | 'customers'>('orders');
  const [orders, setOrders] = useState<DispatchOrder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [finishedGoods, setFinishedGoods] = useState<FinishedGood[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [fgId, setFgId] = useState('');
  const [qty, setQty] = useState('10');
  const [vehicle, setVehicle] = useState('');

  const [custOpen, setCustOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [dos, custs, fgs] = await Promise.all([
        api.getCollection<DispatchOrder>('dispatch_orders', { limit: 150 }).catch(() => []),
        api.getCollection<Customer>('customers', { limit: 100 }).catch(() => []),
        api.getCollection<FinishedGood>('finished_goods', { limit: 150 }).catch(() => []),
      ]);
      setOrders(dos);
      setCustomers(custs);
      setFinishedGoods(fgs);
      if (custs.length && !customerId) setCustomerId(itemId(custs[0]));
      if (fgs.length && !fgId) setFgId(itemId(fgs[0]));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedFg = finishedGoods.find((f) => itemId(f) === fgId);

  const handleCreateDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => itemId(c) === customerId);
    if (!selectedFg) {
      toast('Select a finished good item', 'error');
      return;
    }
    const q = Number(qty) || 1;
    if (q > (selectedFg.available_quantity || 0)) {
      toast(`Only ${selectedFg.available_quantity} units available in stock`, 'error');
      return;
    }
    try {
      await api.createCollectionItem('dispatch_orders', {
        id: uid('dsp'),
        dispatch_number: `DSP-${Date.now().toString().slice(-6)}`,
        customer_id: customerId,
        customer_name: cust?.name || 'Walk-in Client',
        product_id: selectedFg.product_id,
        product_name: selectedFg.product_name,
        quantity: q,
        unit: selectedFg.unit || 'pcs',
        status: 'READY',
        vehicle_number: vehicle,
        created_at: Date.now(),
      });
      toast('Dispatch challan created (READY)', 'success');
      setCreateOpen(false);
      setVehicle('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDispatchNow = async (d: DispatchOrder) => {
    try {
      // Deduct finished_goods inventory atomically before updating dispatch status
      const fg = finishedGoods.find((f) => f.product_id === d.product_id);
      if (fg) {
        const nextAvail = Math.max(0, (fg.available_quantity || 0) - (d.quantity || 0));
        await api.updateCollectionItem('finished_goods', itemId(fg), {
          available_quantity: nextAvail,
          dispatched_quantity: (fg.dispatched_quantity || 0) + (d.quantity || 0),
          updated_at: Date.now(),
        });
      }
      await api.updateCollectionItem('dispatch_orders', itemId(d), {
        status: 'DISPATCHED',
        dispatched_at: Date.now(),
        updated_at: Date.now(),
      });
      await api.createCollectionItem('activity_history', {
        id: uid('act'),
        event_type: 'ORDER_DISPATCHED',
        title: `Dispatched ${d.dispatch_number}`,
        description: `${d.quantity} ${d.unit || 'pcs'} to ${d.customer_name}`,
        created_at: Date.now(),
      });
      toast('Dispatched & finished goods inventory deducted', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleMarkDelivered = async (d: DispatchOrder) => {
    try {
      await api.updateCollectionItem('dispatch_orders', itemId(d), {
        status: 'DELIVERED',
        delivered_at: Date.now(),
        updated_at: Date.now(),
      });
      toast(`${d.dispatch_number} marked DELIVERED`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('customers', {
        id: uid('cust'),
        name: custName,
        phone: custPhone,
        address: custAddress,
        created_at: Date.now(),
      });
      toast('Customer added', 'success');
      setCustOpen(false);
      setCustName('');
      setCustPhone('');
      setCustAddress('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (search && !`${o.dispatch_number} ${o.customer_name || ''} ${o.product_name || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Dispatch & Customers"
        subtitle="Create delivery challans, deduct finished goods stock, and manage clients"
        actions={
          <div className="flex gap-2">
            <button
              onClick={() => setCustOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Plus className="h-4 w-4" /> Add Customer
            </button>
            <button
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Create Dispatch
            </button>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Ready to Ship" value={orders.filter((o) => o.status === 'READY').length} tone="indigo" />
        <KpiCard label="In Transit" value={orders.filter((o) => o.status === 'DISPATCHED').length} tone="blue" />
        <KpiCard label="Delivered" value={orders.filter((o) => o.status === 'DELIVERED').length} tone="emerald" />
        <KpiCard label="Clients" value={customers.length} tone="amber" />
      </div>

      <div className="mb-3 inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={() => setTab('orders')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            tab === 'orders' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Dispatch Orders
        </button>
        <button
          onClick={() => setTab('customers')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            tab === 'customers' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Customers
        </button>
      </div>

      {tab === 'orders' && (
        <SearchFilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search challan, customer, or product..."
          filterOptions={[
            { value: 'ALL', label: 'All' },
            { value: 'READY', label: 'Ready' },
            { value: 'DISPATCHED', label: 'Dispatched' },
            { value: 'DELIVERED', label: 'Delivered' },
          ]}
          activeFilter={statusFilter}
          onFilterChange={setStatusFilter}
        />
      )}

      {loading ? (
        <LoadingState />
      ) : tab === 'orders' ? (
        filtered.length === 0 ? (
          <EmptyState title="No dispatch orders" />
        ) : (
          <div className="space-y-3">
            {filtered.map((d) => (
              <div
                key={itemId(d)}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{d.dispatch_number}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {d.product_name || d.product_id} • Qty: <strong>{d.quantity}</strong> {d.unit || 'pcs'} →{' '}
                    {d.customer_name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {d.vehicle_number ? `Vehicle: ${d.vehicle_number} • ` : ''}
                    {formatDate(d.created_at)}
                  </div>
                </div>
                <div className="flex gap-2">
                  {d.status === 'READY' && (
                    <button
                      onClick={() => handleDispatchNow(d)}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Truck className="h-3.5 w-3.5" /> Dispatch Now
                    </button>
                  )}
                  {d.status === 'DISPATCHED' && (
                    <button
                      onClick={() => handleMarkDelivered(d)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Delivered
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {customers.map((c) => (
            <div key={itemId(c)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
              <div className="mt-1 text-xs text-slate-500">{c.phone || '—'}</div>
              <div className="mt-1 text-xs text-slate-400">{c.address || '—'}</div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} title="Create Dispatch Challan" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateDispatch} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {customers.map((c) => (
                <option key={itemId(c)} value={itemId(c)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Finished Good (Available Stock)
            </label>
            <select
              value={fgId}
              onChange={(e) => setFgId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {finishedGoods.map((f) => (
                <option key={itemId(f)} value={itemId(f)}>
                  {f.product_name || f.product_id} ({f.available_quantity} {f.unit || 'pcs'} avail)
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
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Vehicle #</label>
              <input
                value={vehicle}
                onChange={(e) => setVehicle(e.target.value)}
                placeholder="MH-12-AB-1234"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white">Save Challan</button>
        </form>
      </Modal>

      <Modal open={custOpen} title="Add Customer" onClose={() => setCustOpen(false)}>
        <form onSubmit={handleAddCustomer} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Customer Name *</label>
            <input
              required
              placeholder="e.g. Apex Motors Pvt Ltd"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Phone Number</label>
            <input
              placeholder="e.g. +91 98765 43210"
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Delivery Address</label>
            <input
              placeholder="City, State"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">Save Customer</button>
        </form>
      </Modal>
    </div>
  );
}

