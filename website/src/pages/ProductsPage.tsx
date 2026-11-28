import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Layers } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, KpiCard, LoadingState, Modal, PageHeader } from '../components/ui';
import type { Bom, BomItem, Material, Product } from '../types/erp';

export function ProductsPage() {
  const { toast } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [boms, setBoms] = useState<Bom[]>([]);
  const [bomItems, setBomItems] = useState<BomItem[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [desc, setDesc] = useState('');

  const [addBomMatId, setAddBomMatId] = useState('');
  const [addBomQty, setAddBomQty] = useState('1');

  const load = async () => {
    setLoading(true);
    try {
      const [prd, bm, bmi, mat] = await Promise.all([
        api.getCollection<Product>('products', { limit: 150 }).catch(() => []),
        api.getCollection<Bom>('bom', { limit: 150 }).catch(() => []),
        api.getCollection<BomItem>('bom_items', { limit: 300 }).catch(() => []),
        api.getCollection<Material>('materials', { limit: 200 }).catch(() => []),
      ]);
      setProducts(prd);
      setBoms(bm);
      setBomItems(bmi);
      setMaterials(mat);
      if (mat.length && !addBomMatId) setAddBomMatId(itemId(mat[0]));
      if (prd.length && !selectedProduct) setSelectedProduct(prd[0]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('products', {
        id: uid('prd'),
        code: code || `PRD-${Date.now().toString().slice(-4)}`,
        name,
        unit,
        description: desc,
        created_at: Date.now(),
      });
      toast('Product created', 'success');
      setCreateOpen(false);
      setCode('');
      setName('');
      setDesc('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!confirm(`Delete product ${p.name}?`)) return;
    try {
      await api.deleteCollectionItem('products', itemId(p));
      toast('Product deleted', 'success');
      if (selectedProduct && itemId(selectedProduct) === itemId(p)) setSelectedProduct(null);
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const activeBom = selectedProduct ? boms.find((b) => b.product_id === itemId(selectedProduct)) : null;
  const activeLines = activeBom ? bomItems.filter((i) => i.bom_id === itemId(activeBom)) : [];

  const handleAddBomLine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !addBomMatId) return;
    try {
      let bomId = activeBom ? itemId(activeBom) : '';
      if (!bomId) {
        bomId = uid('bom');
        await api.createCollectionItem('bom', {
          id: bomId,
          product_id: itemId(selectedProduct),
          version: '1.0',
          is_active: true,
          output_quantity: 1,
          created_at: Date.now(),
        });
      }
      const mat = materials.find((m) => itemId(m) === addBomMatId);
      await api.createCollectionItem('bom_items', {
        id: uid('bmi'),
        bom_id: bomId,
        product_id: itemId(selectedProduct),
        material_id: addBomMatId,
        material_name: mat?.name,
        quantity_per_unit: Number(addBomQty) || 1,
        unit: mat?.unit,
      });
      toast('BOM component added', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const handleDeleteBomLine = async (line: BomItem) => {
    try {
      await api.deleteCollectionItem('bom_items', itemId(line));
      toast('Component removed from BOM', 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Products & Bill of Materials (BOM)"
        subtitle="Manage SKU catalog and per-unit raw material recipes"
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Product
          </button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard label="Total SKUs" value={products.length} tone="blue" />
        <KpiCard label="Configured BOMs" value={boms.length} tone="emerald" />
        <KpiCard label="Total BOM Lines" value={bomItems.length} tone="indigo" />
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Products List */}
          <div className="space-y-2.5 lg:col-span-2">
            {products.length === 0 ? (
              <EmptyState title="No products yet" />
            ) : (
              products.map((p) => {
                const isSel = selectedProduct && itemId(selectedProduct) === itemId(p);
                const bom = boms.find((b) => b.product_id === itemId(p));
                const count = bom ? bomItems.filter((i) => i.bom_id === itemId(bom)).length : 0;
                return (
                  <div
                    key={itemId(p)}
                    onClick={() => setSelectedProduct(p)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                      isSel
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/30'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-blue-600">{p.code}</div>
                      <div className="font-bold text-slate-900 dark:text-white">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        Unit: {p.unit} • {count} BOM items
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteProduct(p);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Interactive BOM Editor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
            {!selectedProduct ? (
              <EmptyState title="Select a product to view or edit its BOM" />
            ) : (
              <>
                <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <Layers className="h-5 w-5 text-blue-600" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      BOM Recipe: {selectedProduct.name}
                    </h2>
                    <p className="text-xs text-slate-500">Materials required per 1 {selectedProduct.unit}</p>
                  </div>
                </div>

                <form onSubmit={handleAddBomLine} className="mb-4 flex flex-wrap gap-2">
                  <select
                    value={addBomMatId}
                    onChange={(e) => setAddBomMatId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {materials.map((m) => (
                      <option key={itemId(m)} value={itemId(m)}>
                        {m.name} ({m.current_stock} {m.unit} avail)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    value={addBomQty}
                    onChange={(e) => setAddBomQty(e.target.value)}
                    className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
                    Add Line
                  </button>
                </form>

                {activeLines.length === 0 ? (
                  <EmptyState title="No BOM components configured" description="Add raw materials above." />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeLines.map((line) => {
                      const mat = materials.find((m) => itemId(m) === line.material_id);
                      return (
                        <div key={itemId(line)} className="flex items-center justify-between py-3">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {mat?.name || line.material_name || line.material_id}
                            </div>
                            <div className="text-xs text-slate-500">
                              Qty/Unit: <strong>{line.quantity_per_unit}</strong> {mat?.unit || line.unit || ''} • In Stock:{' '}
                              {mat?.current_stock ?? '—'}
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteBomLine(line)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <Modal open={createOpen} title="Create Product SKU" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Code</label>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PRD-001"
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
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Description</label>
            <textarea
              rows={2}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Product
          </button>
        </form>
      </Modal>
    </div>
  );
}

