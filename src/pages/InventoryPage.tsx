import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Edit2, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDateTime, hasPermission } from '../lib/calculations';
import { productSchema } from '../lib/validation';
import { Product, ProductStatus, StockMovementType } from '../types';
import { Button, EmptyState, Input, Modal, PageHeader, Pagination, Select, Textarea } from '../components/ui/Primitives';

export function InventoryPage() {
  const { data, activeRole, saveProduct, adjustStock, notify } = useApp();
  const [tab, setTab] = useState<'catalog' | 'reorder' | 'movements'>('catalog');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [prodModal, setProdModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const pageSize = 12;

  const canEdit = hasPermission(activeRole, 'manage_products');

  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: '',
    unit: 'unit',
    currentStock: 0,
    minStockThreshold: 10,
    reorderQty: 20,
    preferredSupplierId: '',
    lastPurchasePrice: 0,
    status: 'active' as ProductStatus,
  });

  const [adjForm, setAdjForm] = useState({
    type: 'adjustment_in' as StockMovementType,
    quantity: 1,
    notes: '',
  });

  const openProdModal = (p?: Product | null) => {
    setEditing(p || null);
    setForm({
      name: p?.name || '',
      sku: p?.sku || '',
      category: p?.category || '',
      unit: p?.unit || 'unit',
      currentStock: p?.currentStock ?? 0,
      minStockThreshold: p?.minStockThreshold ?? 10,
      reorderQty: p?.reorderQty ?? 20,
      preferredSupplierId: p?.preferredSupplierId || '',
      lastPurchasePrice: p?.lastPurchasePrice ?? 0,
      status: p?.status || 'active',
    });
    setProdModal(true);
  };

  const supplierMap = useMemo(() => new Map((data?.suppliers || []).map((s) => [s.id, s.companyName])), [data]);

  const reorderItems = useMemo(() => {
    if (!data) return [];
    return data.products
      .filter((p) => p.status === 'active' && p.currentStock < p.minStockThreshold)
      .map((p) => ({
        ...p,
        deficit: p.minStockThreshold - p.currentStock,
        suggestedQty: Math.max(p.reorderQty || p.minStockThreshold * 2 - p.currentStock, p.minStockThreshold - p.currentStock),
      }));
  }, [data]);

  const catalogItems = useMemo(() => {
    if (!data) return [];
    return data.products.filter((p) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
    });
  }, [data, search]);

  if (!data) return null;

  const activeList = tab === 'reorder' ? reorderItems : catalogItems;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const pageItems = activeList.slice((page - 1) * pageSize, page * pageSize);

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse({
      ...form,
      currentStock: Number(form.currentStock),
      minStockThreshold: Number(form.minStockThreshold),
      reorderQty: Number(form.reorderQty),
      lastPurchasePrice: Number(form.lastPurchasePrice),
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check product details.', 'error');
      return;
    }
    try {
      await saveProduct(parsed.data, editing?.id);
      setProdModal(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save product.', 'error');
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    if (adjForm.quantity <= 0) {
      notify('Quantity must be greater than zero.', 'error');
      return;
    }
    try {
      await adjustStock({ productId: adjustTarget.id, type: adjForm.type, quantity: Number(adjForm.quantity), notes: adjForm.notes });
      setAdjustTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Stock adjustment failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory & Reorder Intelligence"
        subtitle="Stock levels only change through verified Goods Receipts or logged manual adjustments."
        actions={
          canEdit ? (
            <Button onClick={() => openProdModal(null)}>
              <Plus className="w-4 h-4" />
              Add Product
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab('catalog');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'catalog' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'}`}
          >
            Product Catalog ({data.products.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('reorder');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'reorder' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'}`}
          >
            Reorder Suggestions ({reorderItems.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('movements');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'movements' ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'}`}
          >
            Stock Movements ({data.stockMovements.length})
          </button>
        </div>

        {tab !== 'movements' && (
          <div className="relative w-64">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SKU or name..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        )}
      </div>

      {tab === 'movements' ? (
        data.stockMovements.length === 0 ? (
          <EmptyState title="No stock movements yet" description="Verified goods receipts and manual adjustments appear here." />
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="text-left px-5 py-3">Timestamp</th>
                    <th className="text-left px-4 py-3">SKU / Product</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-right px-4 py-3">Change</th>
                    <th className="text-right px-4 py-3">Before</th>
                    <th className="text-right px-4 py-3">After</th>
                    <th className="text-left px-5 py-3">Reference / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {data.stockMovements.map((m) => {
                    const isOut = m.type === 'adjustment_out' || m.type === 'damaged_writeoff';
                    return (
                      <tr key={m.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3 text-xs text-[#64748B] whitespace-nowrap">{formatDateTime(m.createdAt)}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0F172A] text-xs">{m.productName}</div>
                          <div className="font-mono text-[11px] text-[#64748B]">{m.sku}</div>
                        </td>
                        <td className="px-4 py-3 text-xs capitalize text-[#475569]">{m.type.replace('_', ' ')}</td>
                        <td className={`px-4 py-3 text-right font-mono tabular-nums font-medium ${isOut ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                          {isOut ? `-${m.quantity}` : `+${m.quantity}`}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#64748B]">{m.previousStock}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A] font-medium">{m.newStock}</td>
                        <td className="px-5 py-3 text-xs text-[#475569]">{m.referenceId ? `${m.referenceId} · ` : ''}{m.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : activeList.length === 0 ? (
        <EmptyState
          title={tab === 'reorder' ? 'All SKUs are above threshold' : 'No products found'}
          description={tab === 'reorder' ? 'No reorder purchase orders are needed right now.' : 'Add SKUs to your catalog to track stock and reorder suggestions.'}
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">SKU</th>
                  <th className="text-left px-4 py-3">Product</th>
                  <th className="text-left px-4 py-3">Preferred Supplier</th>
                  <th className="text-right px-4 py-3">Stock</th>
                  <th className="text-right px-4 py-3">Min Threshold</th>
                  {tab === 'reorder' && <th className="text-right px-4 py-3">Suggested Order</th>}
                  <th className="text-right px-4 py-3">Last Price</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageItems.map((item) => {
                  const low = item.currentStock < item.minStockThreshold;
                  const suggested = (item as typeof item & { suggestedQty?: number }).suggestedQty || item.reorderQty || item.minStockThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono text-xs text-[#475569]">{item.sku}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0F172A]">{item.name}</div>
                        <div className="text-[11px] text-[#64748B]">{item.category || 'General'} · {item.unit}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569]">
                        {item.preferredSupplierId ? supplierMap.get(item.preferredSupplierId) || '—' : '—'}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono tabular-nums font-semibold ${low ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
                        {item.currentStock}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#64748B]">{item.minStockThreshold}</td>
                      {tab === 'reorder' && (
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#1D4ED8]">
                          {suggested} {item.unit}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                        {formatCurrency(item.lastPurchasePrice, data.business.currency)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {low && hasPermission(activeRole, 'manage_pos') && (
                            <Link to={`/purchase-orders/new?productId=${item.id}`}>
                              <Button size="sm" variant="outline">
                                Create PO
                                <ArrowRight className="w-3 h-3" />
                              </Button>
                            </Link>
                          )}
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustTarget(item);
                                  setAdjForm({ type: 'adjustment_in', quantity: 1, notes: '' });
                                }}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                                title="Adjust stock"
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openProdModal(item)}
                                className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                                title="Edit product"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} totalItems={activeList.length} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}

      <Modal open={prodModal} onClose={() => setProdModal(false)} title={editing ? 'Edit Product' : 'Add Product'} maxWidth="max-w-xl">
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Input label="Product Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input label="SKU" required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Input label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <Input label="Unit" required placeholder="box, unit, kg" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            <Input label="Last Purchase Price" type="number" step="0.01" min="0" required value={form.lastPurchasePrice} onChange={(e) => setForm({ ...form, lastPurchasePrice: Number(e.target.value) })} />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <Input label="Current Stock" type="number" min="0" required value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: Number(e.target.value) })} />
            <Input label="Min Threshold" type="number" min="0" required value={form.minStockThreshold} onChange={(e) => setForm({ ...form, minStockThreshold: Number(e.target.value) })} />
            <Input label="Suggested Reorder Qty" type="number" min="0" value={form.reorderQty} onChange={(e) => setForm({ ...form, reorderQty: Number(e.target.value) })} />
          </div>
          <Select label="Preferred Supplier" value={form.preferredSupplierId} onChange={(e) => setForm({ ...form, preferredSupplierId: e.target.value })}>
            <option value="">None selected</option>
            {data.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.companyName}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setProdModal(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add Product'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)} title={`Adjust Stock — ${adjustTarget?.sku || ''}`} maxWidth="max-w-md">
        <form onSubmit={handleAdjust} className="space-y-4">
          <div className="text-xs text-[#64748B]">
            Current stock on hand: <strong className="font-mono text-[#0F172A]">{adjustTarget?.currentStock} {adjustTarget?.unit}</strong>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Adjustment Type" value={adjForm.type} onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value as StockMovementType })}>
              <option value="adjustment_in">Adjustment In (+)</option>
              <option value="adjustment_out">Adjustment Out (-)</option>
              <option value="damaged_writeoff">Damaged Write-Off (-)</option>
            </Select>
            <Input label="Quantity" type="number" min="1" required value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: Number(e.target.value) })} />
          </div>
          <Textarea label="Reason / Cycle Count Notes" value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>Cancel</Button>
            <Button type="submit">Log Adjustment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
