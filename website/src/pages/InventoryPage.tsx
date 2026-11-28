import React, { useEffect, useState } from 'react';
import { Plus, ArrowUpDown, Trash2 } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader, SearchFilterBar, StatusBadge, formatDateTime } from '../components/ui';
import type { Material } from '../types/erp';

export function InventoryPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<'materials' | 'ledger'>('materials');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [txTypeFilter, setTxTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('10');

  const [moveMat, setMoveMat] = useState<Material | null>(null);
  const [moveType, setMoveType] = useState<'IN' | 'OUT' | 'SET'>('IN');
  const [moveQty, setMoveQty] = useState('10');
  const [moveNotes, setMoveNotes] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [mats, txs] = await Promise.all([
        api.getCollection<Material>('materials', { limit: 200 }).catch(() => []),
        api.getCollection('stock_transactions', { limit: 150 }).catch(() => []),
      ]);
      setMaterials(mats);
      setTransactions(txs);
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
      await api.createCollectionItem('materials', {
        id: uid('mat'),
        code: code || `MAT-${Date.now().toString().slice(-4)}`,
        name,
        unit,
        current_stock: Number(stock) || 0,
        min_stock: Number(minStock) || 0,
        created_at: Date.now(),
        updated_at: Date.now(),
      });
      toast('Material added', 'success');
      setAddOpen(false);
      setCode('');
      setName('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveMat) return;
    const qty = Number(moveQty) || 0;
    const current = moveMat.current_stock || 0;
    const next = moveType === 'IN' ? current + qty : moveType === 'OUT' ? Math.max(0, current - qty) : qty;

    try {
      await api.updateCollectionItem('materials', itemId(moveMat), {
        current_stock: next,
        updated_at: Date.now(),
      });
      await api.createCollectionItem('stock_transactions', {
        id: uid('tx'),
        material_id: itemId(moveMat),
        material_name: moveMat.name,
        transaction_type: moveType,
        quantity: qty,
        notes: moveNotes || `${moveType} stock adjustment`,
        created_at: Date.now(),
      });
      toast('Stock updated & ledger recorded', 'success');
      setMoveMat(null);
      setMoveNotes('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDelete = async (m: Material) => {
    if (!confirm(`Delete material ${m.name}?`)) return;
    try {
      await api.deleteCollectionItem('materials', itemId(m));
      toast('Material deleted', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const lowCount = materials.filter((m) => (m.current_stock || 0) <= (m.min_stock || 0)).length;
  const filtered = materials.filter((m) => {
    if (lowStockOnly && (m.current_stock || 0) > (m.min_stock || 0)) return false;
    if (search && !`${m.code} ${m.name}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const filteredTx = transactions.filter((tx) => {
    if (txTypeFilter !== 'ALL' && tx.transaction_type !== txTypeFilter) return false;
    if (search && !`${tx.material_name || tx.material_id} ${tx.notes || ''}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Stock & Raw Materials"
        subtitle="Real-time inventory levels, reorder thresholds, and stock movement ledger"
        actions={
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Add Material
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard label="Total Materials" value={materials.length} tone="blue" />
        <KpiCard label="Low Stock Items" value={lowCount} tone="rose" />
        <KpiCard label="Ledger Movements" value={transactions.length} tone="emerald" />
      </div>

      <div className="mb-3 inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={() => setTab('materials')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            tab === 'materials' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Materials
        </button>
        <button
          onClick={() => setTab('ledger')}
          className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
            tab === 'ledger' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Stock Ledger
        </button>
      </div>

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        placeholder={tab === 'materials' ? 'Search material code or name...' : 'Search ledger material or notes...'}
        filterOptions={
          tab === 'materials'
            ? [
                { value: 'ALL', label: 'All Materials' },
                { value: 'LOW', label: `Low Stock Only (${lowCount})` },
              ]
            : [
                { value: 'ALL', label: 'All Types' },
                { value: 'IN', label: 'Stock IN' },
                { value: 'OUT', label: 'Stock OUT' },
                { value: 'SET', label: 'Stock SET' },
              ]
        }
        activeFilter={tab === 'materials' ? (lowStockOnly ? 'LOW' : 'ALL') : txTypeFilter}
        onFilterChange={(v) => {
          if (tab === 'materials') setLowStockOnly(v === 'LOW');
          else setTxTypeFilter(v);
        }}
      />

      {loading ? (
        <LoadingState />
      ) : tab === 'materials' ? (
        filtered.length === 0 ? (
          <EmptyState title="No materials match filter" />
        ) : (
          <>
            <div className="space-y-3 md:hidden">
              {filtered.map((m) => {
                const isLow = (m.current_stock || 0) <= (m.min_stock || 0);
                return (
                  <div
                    key={itemId(m)}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-mono text-xs font-bold text-blue-600">{m.code}</div>
                        <div className="font-bold text-slate-900 dark:text-white">{m.name}</div>
                      </div>
                      <StatusBadge status={isLow ? 'CRITICAL' : 'ACTIVE'} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      <span>Stock: <strong className="text-slate-900 dark:text-white">{m.current_stock} {m.unit}</strong></span>
                      <span>Min: {m.min_stock ?? 0} {m.unit}</span>
                    </div>
                    <div className="mt-3 flex justify-end gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <button
                        onClick={() => setMoveMat(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
                      </button>
                      <button
                        onClick={() => handleDelete(m)}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white md:block dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Min Level</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((m) => {
                    const isLow = (m.current_stock || 0) <= (m.min_stock || 0);
                    return (
                      <tr key={itemId(m)}>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-blue-600">{m.code}</td>
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{m.name}</td>
                        <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-200">
                          {m.current_stock} {m.unit}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {m.min_stock ?? 0} {m.unit}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={isLow ? 'CRITICAL' : 'ACTIVE'} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => setMoveMat(m)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
                            </button>
                            <button
                              onClick={() => handleDelete(m)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Material</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTx.map((tx) => (
                <tr key={itemId(tx)}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {tx.material_name || tx.material_id}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={tx.transaction_type} /></td>
                  <td className="px-4 py-3 font-bold">{tx.quantity}</td>
                  <td className="px-4 py-3 text-slate-500">{tx.notes || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(tx.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={addOpen} title="Add Raw Material" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Code</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="MAT-101"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Unit</label>
              <input
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Material Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Opening Stock</label>
              <input
                type="number"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Min Threshold</label>
              <input
                type="number"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Material
          </button>
        </form>
      </Modal>

      <Modal
        open={Boolean(moveMat)}
        title={`Adjust Stock — ${moveMat?.name || ''}`}
        onClose={() => setMoveMat(null)}
      >
        <form onSubmit={handleMove} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {(['IN', 'OUT', 'SET'] as const).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setMoveType(t)}
                className={`rounded-xl py-2 text-xs font-bold ${
                  moveType === t ? 'bg-blue-600 text-white' : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Quantity ({moveMat?.unit})
            </label>
            <input
              type="number"
              min={0}
              step="any"
              required
              value={moveQty}
              onChange={(e) => setMoveQty(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</label>
            <input
              value={moveNotes}
              onChange={(e) => setMoveNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Apply Stock Movement
          </button>
        </form>
      </Modal>
    </div>
  );
}

