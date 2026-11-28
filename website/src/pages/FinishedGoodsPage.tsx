import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ArrowUpDown } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, StatusBadge } from '../components/ui';
import type { FinishedGood, Product } from '../types/erp';

export function FinishedGoodsPage() {
  const { toast } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<FinishedGood[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [intakeOpen, setIntakeOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('50');
  const [location, setLocation] = useState('WH-A1');

  const [adjustItem, setAdjustItem] = useState<FinishedGood | null>(null);
  const [adjustQty, setAdjustQty] = useState('0');

  const load = async () => {
    setLoading(true);
    try {
      const [fgs, prds] = await Promise.all([
        api.getCollection<FinishedGood>('finished_goods', { limit: 150 }).catch(() => []),
        api.getCollection<Product>('products', { limit: 150 }).catch(() => []),
      ]);
      setItems(fgs);
      setProducts(prds);
      if (prds.length && !productId) setProductId(itemId(prds[0]));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    const prd = products.find((p) => itemId(p) === productId);
    try {
      await api.createCollectionItem('finished_goods', {
        id: uid('fg'),
        product_id: productId,
        product_name: prd?.name || 'Product',
        product_code: prd?.code,
        unit: prd?.unit || 'pcs',
        available_quantity: Number(qty) || 0,
        produced_quantity: Number(qty) || 0,
        location,
        created_at: Date.now(),
        updated_at: Date.now(),
      });
      toast('Finished goods intake recorded', 'success');
      setIntakeOpen(false);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    try {
      await api.updateCollectionItem('finished_goods', itemId(adjustItem), {
        available_quantity: Math.max(0, Number(adjustQty) || 0),
        updated_at: Date.now(),
      });
      toast('Finished goods stock updated', 'success');
      setAdjustItem(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const totalAvail = items.reduce((s, i) => s + (i.available_quantity || 0), 0);
  const filtered = items.filter((i) =>
    `${i.product_name || ''} ${i.product_code || ''} ${i.location || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Finished Goods Warehouse"
        subtitle="Ready-to-ship stock, batch locations, and warehouse adjustments"
        actions={
          <button
            onClick={() => setIntakeOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Intake Stock
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard label="Total SKUs" value={items.length} tone="blue" />
        <KpiCard label="Available Units" value={totalAvail.toLocaleString()} tone="emerald" />
        <KpiCard label="In-Stock SKUs" value={items.filter((i) => (i.available_quantity || 0) > 0).length} tone="indigo" />
      </div>

      <div className="mb-4 flex justify-end">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product or warehouse location..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm sm:w-72 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : filtered.length === 0 ? (
        <EmptyState title="No finished goods records" />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.map((fg) => (
              <div key={itemId(fg)} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{fg.product_name || fg.product_id}</div>
                    <div className="text-xs text-slate-500">{fg.location || 'Main Warehouse'}</div>
                  </div>
                  <StatusBadge status={(fg.available_quantity || 0) > 0 ? 'READY' : 'IDLE'} />
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <span className="text-sm font-bold text-emerald-600">
                    {fg.available_quantity} {fg.unit || 'pcs'} avail
                  </span>
                  <button
                    onClick={() => {
                      setAdjustItem(fg);
                      setAdjustQty(String(fg.available_quantity || 0));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" /> Set Qty
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Produced</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((fg) => (
                  <tr key={itemId(fg)}>
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {fg.product_name || fg.product_id}
                    </td>
                    <td className="px-4 py-3 font-bold text-emerald-600">
                      {fg.available_quantity} {fg.unit || 'pcs'}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{fg.produced_quantity ?? 0}</td>
                    <td className="px-4 py-3 text-slate-500">{fg.location || 'Main Warehouse'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={(fg.available_quantity || 0) > 0 ? 'READY' : 'IDLE'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setAdjustItem(fg);
                          setAdjustQty(String(fg.available_quantity || 0));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Set Qty
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal open={intakeOpen} title="Intake Finished Goods" onClose={() => setIntakeOpen(false)}>
        <form onSubmit={handleIntake} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Product</label>
            {products.length === 0 ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <span className="text-xs text-slate-500 dark:text-slate-400">No products available yet.</span>
                <button
                  type="button"
                  onClick={() => {
                    setIntakeOpen(false);
                    navigate('/products');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Product
                </button>
              </div>
            ) : (
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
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
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Location</label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Intake
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(adjustItem)}
        title={`Set Available Qty — ${adjustItem?.product_name || ''}`}
        onClose={() => setAdjustItem(null)}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Available Quantity ({adjustItem?.unit || 'pcs'}) *
            </label>
            <input
              type="number"
              min={0}
              required
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Update Stock
          </button>
        </form>
      </Modal>
    </div>
  );
}

