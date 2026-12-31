import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Copy, Download, PackageCheck, Plus, Printer, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateLineTotals,
  calculatePOTotals,
  formatCurrency,
  formatDate,
  formatDateTime,
  hasPermission,
  isPODelayed,
  NEXT_PO_TRANSITIONS,
  PO_STATUS_LABELS,
  PO_STATUS_TONES,
} from '../lib/calculations';
import { exportPurchaseOrderPDF } from '../lib/export';
import { purchaseOrderSchema } from '../lib/validation';
import { POStatus } from '../types';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
  Textarea,
} from '../components/ui/Primitives';

export function PurchaseOrdersListPage() {
  const { data, activeRole, duplicatePurchaseOrder, notify } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const canManage = hasPermission(activeRole, 'manage_pos');

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.purchaseOrders
      .filter((po) => {
        if (statusFilter !== 'all' && po.status !== statusFilter) return false;
        if (supplierFilter !== 'all' && po.supplierId !== supplierFilter) return false;
        if (fromDate && po.orderDate < fromDate) return false;
        if (toDate && po.orderDate > toDate) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return po.poNumber.toLowerCase().includes(q) || po.supplierName.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
  }, [data, statusFilter, supplierFilter, fromDate, toDate, search]);

  if (!data) return null;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchase Orders"
        subtitle={`${data.purchaseOrders.length} total orders across the procurement lifecycle`}
        actions={
          canManage ? (
            <Link to="/purchase-orders/new">
              <Button>
                <Plus className="w-4 h-4" />
                Create Purchase Order
              </Button>
            </Link>
          ) : null
        }
      />

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative w-60">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search PO # or supplier..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs border border-[#E2E8F0] rounded-lg bg-white text-[#334155]"
        >
          <option value="all">All statuses</option>
          {Object.entries(PO_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={supplierFilter}
          onChange={(e) => {
            setSupplierFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-1.5 text-xs border border-[#E2E8F0] rounded-lg bg-white text-[#334155]"
        >
          <option value="all">All suppliers</option>
          {data.suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.companyName}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg text-[#334155]"
          aria-label="From date"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="px-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-lg text-[#334155]"
          aria-label="To date"
        />
        {(fromDate || toDate || statusFilter !== 'all' || supplierFilter !== 'all' || search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('all');
              setSupplierFilter('all');
              setFromDate('');
              setToDate('');
              setPage(1);
            }}
            className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No purchase orders found"
          description="Create a new purchase order or adjust your active filters."
          action={
            canManage ? (
              <Link to="/purchase-orders/new">
                <Button>Create Purchase Order</Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">PO Number</th>
                  <th className="text-left px-4 py-3">Supplier</th>
                  <th className="text-left px-4 py-3">Order Date</th>
                  <th className="text-left px-4 py-3">Expected Delivery</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-4 py-3">Total</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageItems.map((po) => {
                  const delayed = isPODelayed(po);
                  const items = data.purchaseOrderItems.filter((i) => i.poId === po.id);
                  const sup = data.suppliers.find((s) => s.id === po.supplierId);
                  return (
                    <tr key={po.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono font-medium">
                        <Link to={`/purchase-orders/${po.id}`} className="text-[#1D4ED8] hover:underline">
                          {po.poNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-[#0F172A]">{po.supplierName}</td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">{formatDate(po.orderDate)}</td>
                      <td className={`px-4 py-3 text-xs tabular-nums ${delayed ? 'text-[#B91C1C] font-medium' : 'text-[#475569]'}`}>
                        {formatDate(po.expectedDeliveryDate)}
                        {delayed ? ' · Delayed' : ''}
                      </td>
                      <td className={`px-4 py-3 text-xs font-medium ${PO_STATUS_TONES[po.status]}`}>
                        {PO_STATUS_LABELS[po.status]}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatCurrency(po.grandTotal, data.business.currency)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => exportPurchaseOrderPDF(data.business, po, items, sup)}
                            className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {canManage && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const newId = await duplicatePurchaseOrder(po.id);
                                  navigate(`/purchase-orders/${newId}`);
                                } catch (err) {
                                  notify(err instanceof Error ? err.message : 'Unable to duplicate PO.', 'error');
                                }
                              }}
                              className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                              title="Duplicate PO"
                            >
                              <Copy className="w-3.5 h-3.5" />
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
          <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}

interface DraftLine {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  orderedQty: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
}

export function CreatePurchaseOrderPage() {
  const { data, createPurchaseOrder, updatePurchaseOrder, notify } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editPoId = searchParams.get('edit');
  const prefillSupplierId = searchParams.get('supplierId');
  const prefillProductId = searchParams.get('productId');

  const today = new Date().toISOString().slice(0, 10);
  const plus14 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  const [supplierId, setSupplierId] = useState(prefillSupplierId || '');
  const [orderDate, setOrderDate] = useState(today);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(plus14);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { productId: '', productName: '', sku: '', unit: 'unit', orderedQty: 1, unitPrice: 0, taxRate: data?.settings.defaultTaxRate ?? 8, discount: 0 },
  ]);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    if (editPoId) {
      const po = data.purchaseOrders.find((p) => p.id === editPoId);
      if (po && po.status === 'draft') {
        setSupplierId(po.supplierId);
        setOrderDate(po.orderDate);
        setExpectedDeliveryDate(po.expectedDeliveryDate);
        setNotes(po.notes || '');
        const existingItems = data.purchaseOrderItems.filter((i) => i.poId === po.id);
        if (existingItems.length > 0) {
          setLines(
            existingItems.map((i) => ({
              productId: i.productId || '',
              productName: i.productName,
              sku: i.sku,
              unit: i.unit,
              orderedQty: i.orderedQty,
              unitPrice: i.unitPrice,
              taxRate: i.taxRate,
              discount: i.discount,
            }))
          );
        }
      }
      return;
    }
    if (prefillProductId) {
      const prod = data.products.find((p) => p.id === prefillProductId);
      if (prod) {
        if (prod.preferredSupplierId) setSupplierId(prod.preferredSupplierId);
        const suggestedQty = Math.max(prod.reorderQty || prod.minStockThreshold - prod.currentStock, 1);
        setLines([
          {
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            unit: prod.unit,
            orderedQty: suggestedQty,
            unitPrice: prod.lastPurchasePrice,
            taxRate: data.settings.defaultTaxRate ?? 8,
            discount: 0,
          },
        ]);
      }
    } else if (!supplierId && data.suppliers.length > 0) {
      const firstActive = data.suppliers.find((s) => s.status === 'active') || data.suppliers[0];
      setSupplierId(firstActive.id);
    }
  }, [data, editPoId, prefillProductId]);

  if (!data) return null;

  const totals = calculatePOTotals(lines);

  const handleProductPick = (idx: number, productId: string) => {
    const prod = data.products.find((p) => p.id === productId);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? prod
            ? {
                ...l,
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                unit: prod.unit,
                unitPrice: prod.lastPurchasePrice,
              }
            : { ...l, productId: '' }
          : l
      )
    );
  };

  const handleSubmit = async (submitStatus: POStatus) => {
    const parsed = purchaseOrderSchema.safeParse({
      supplierId,
      orderDate,
      expectedDeliveryDate,
      notes,
      items: lines.map((l) => ({
        ...l,
        orderedQty: Number(l.orderedQty),
        unitPrice: Number(l.unitPrice),
        taxRate: Number(l.taxRate),
        discount: Number(l.discount),
      })),
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check all required fields.');
      return;
    }
    setErrorMsg('');
    setSaving(true);
    try {
      if (editPoId) {
        await updatePurchaseOrder(editPoId, parsed.data);
        navigate(`/purchase-orders/${editPoId}`);
      } else {
        const id = await createPurchaseOrder({ ...parsed.data, status: submitStatus });
        navigate(`/purchase-orders/${id}`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save purchase order.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Link to="/purchase-orders" className="inline-flex items-center gap-1 hover:text-[#0F172A]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Purchase Orders
        </Link>
        <span>/</span>
        <span className="text-[#0F172A]">{editPoId ? 'Edit Draft PO' : 'New Purchase Order'}</span>
      </div>

      <PageHeader
        title={editPoId ? 'Edit Draft Purchase Order' : 'Create Purchase Order'}
        subtitle="PO numbers generate automatically. Subtotal, discount, tax, and final totals update in real time."
      />

      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <Select label="Supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Select supplier...</option>
            {data.suppliers
              .filter((s) => s.status === 'active' || s.id === supplierId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.companyName} ({s.paymentTerms})
                </option>
              ))}
          </Select>
          <Input label="Order Date" type="date" required value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
          <Input label="Expected Delivery Date" type="date" required value={expectedDeliveryDate} onChange={(e) => setExpectedDeliveryDate(e.target.value)} />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Line Items</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  {
                    productId: '',
                    productName: '',
                    sku: '',
                    unit: 'unit',
                    orderedQty: 1,
                    unitPrice: 0,
                    taxRate: data.settings.defaultTaxRate ?? 8,
                    discount: 0,
                  },
                ])
              }
            >
              <Plus className="w-3.5 h-3.5" />
              Add Row
            </Button>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="text-left px-3 py-2.5 min-w-[200px]">Catalog Item / Product</th>
                  <th className="text-left px-2 py-2.5 w-28">SKU</th>
                  <th className="text-right px-2 py-2.5 w-20">Qty</th>
                  <th className="text-left px-2 py-2.5 w-20">Unit</th>
                  <th className="text-right px-2 py-2.5 w-24">Unit Price</th>
                  <th className="text-right px-2 py-2.5 w-20">Discount</th>
                  <th className="text-right px-2 py-2.5 w-20">Tax %</th>
                  <th className="text-right px-3 py-2.5 w-28">Line Total</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {lines.map((line, idx) => {
                  const calc = calculateLineTotals(line);
                  return (
                    <tr key={idx}>
                      <td className="px-3 py-2 space-y-1">
                        <select
                          value={line.productId}
                          onChange={(e) => handleProductPick(idx, e.target.value)}
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded bg-white text-[#334155]"
                        >
                          <option value="">Custom item...</option>
                          {data.products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name}
                            </option>
                          ))}
                        </select>
                        <input
                          placeholder="Product name"
                          value={line.productName}
                          onChange={(e) =>
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, productName: e.target.value } : x)))
                          }
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-[#0F172A]"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          placeholder="SKU"
                          value={line.sku}
                          onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)))}
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded font-mono"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          type="number"
                          min="1"
                          value={line.orderedQty}
                          onChange={(e) =>
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, orderedQty: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          value={line.unit}
                          onChange={(e) => setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))}
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) =>
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.discount}
                          onChange={(e) =>
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, discount: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-2 align-top">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={line.taxRate}
                          onChange={(e) =>
                            setLines((prev) => prev.map((x, i) => (i === idx ? { ...x, taxRate: Number(e.target.value) } : x)))
                          }
                          className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 align-top text-right font-mono tabular-nums font-medium text-[#0F172A] pt-3">
                        {formatCurrency(calc.lineTotal, data.business.currency)}
                      </td>
                      <td className="px-2 py-2 align-top pt-2">
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                            aria-label="Remove line"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 pt-2">
          <div className="lg:col-span-7">
            <Textarea
              label="Notes / Delivery Instructions"
              placeholder="Receiving bay hours, pallet requirements, freight notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between text-[#475569]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal, data.business.currency)}</span>
            </div>
            <div className="flex justify-between text-[#475569]">
              <span>Discount</span>
              <span className="font-mono tabular-nums">-{formatCurrency(totals.discountTotal, data.business.currency)}</span>
            </div>
            <div className="flex justify-between text-[#475569]">
              <span>Tax</span>
              <span className="font-mono tabular-nums">{formatCurrency(totals.taxTotal, data.business.currency)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E2E8F0] text-base font-bold text-[#0F172A]">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatCurrency(totals.grandTotal, data.business.currency)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
          <Button variant="outline" onClick={() => navigate('/purchase-orders')} disabled={saving}>
            Cancel
          </Button>
          <Button variant="outline" onClick={() => handleSubmit('draft')} disabled={saving}>
            {editPoId ? 'Save Draft Changes' : 'Save as Draft'}
          </Button>
          {!editPoId && (
            <Button onClick={() => handleSubmit('pending_approval')} disabled={saving}>
              {saving ? 'Submitting...' : 'Submit for Approval'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PurchaseOrderDetailPage() {
  const { id } = useParams();
  const { data, activeRole, transitionPOStatus, duplicatePurchaseOrder, deleteDraftPO, notify } = useApp();
  const navigate = useNavigate();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const po = data?.purchaseOrders.find((p) => p.id === id);
  if (!data) return null;
  if (!po) {
    return (
      <EmptyState
        title="Purchase order not found"
        description="This order may have been deleted or belongs to another business."
        action={<Button onClick={() => navigate('/purchase-orders')}>Back to Purchase Orders</Button>}
      />
    );
  }

  const items = data.purchaseOrderItems.filter((i) => i.poId === po.id);
  const supplier = data.suppliers.find((s) => s.id === po.supplierId);
  const grns = data.goodsReceipts.filter((g) => g.poId === po.id);
  const invoices = data.invoices.filter((inv) => inv.poId === po.id);
  const logs = data.activityLogs.filter((l) => l.entityId === po.id || grns.some((g) => g.id === l.entityId));
  const canManage = hasPermission(activeRole, 'manage_pos');
  const nextStates = NEXT_PO_TRANSITIONS[po.status] || [];
  const delayed = isPODelayed(po);

  const handleTransition = async (next: POStatus) => {
    if (next === 'cancelled') {
      setCancelOpen(true);
      return;
    }
    try {
      await transitionPOStatus(po.id, next);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Transition failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#64748B] no-print">
        <Link to="/purchase-orders" className="inline-flex items-center gap-1 hover:text-[#0F172A]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Purchase Orders
        </Link>
        <span>/</span>
        <span className="text-[#0F172A] font-mono">{po.poNumber}</span>
      </div>

      <PageHeader
        title={po.poNumber}
        subtitle={`${po.supplierName} · ${PO_STATUS_LABELS[po.status]}${delayed ? ' · Delayed past expected date' : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              Print
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportPurchaseOrderPDF(data.business, po, items, supplier)}>
              <Download className="w-3.5 h-3.5" />
              PDF
            </Button>
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const newId = await duplicatePurchaseOrder(po.id);
                  navigate(`/purchase-orders/${newId}`);
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </Button>
            )}
            {canManage && po.status === 'draft' && (
              <>
                <Link to={`/purchase-orders/new?edit=${po.id}`}>
                  <Button variant="outline" size="sm">Edit Draft</Button>
                </Link>
                <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                  Delete
                </Button>
              </>
            )}
            {['sent', 'partially_received'].includes(po.status) && hasPermission(activeRole, 'receive_goods') && (
              <Link to={`/receiving?poId=${po.id}`}>
                <Button size="sm">
                  <PackageCheck className="w-3.5 h-3.5" />
                  Receive Goods
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {/* Workflow Controls */}
      {canManage && nextStates.length > 0 && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="text-xs text-[#475569]">
            Current status: <strong className={PO_STATUS_TONES[po.status]}>{PO_STATUS_LABELS[po.status]}</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {nextStates.map((st) => (
              <Button
                key={st}
                size="sm"
                variant={st === 'cancelled' ? 'outline' : 'primary'}
                onClick={() => handleTransition(st)}
              >
                {st === 'pending_approval'
                  ? 'Submit for Approval'
                  : st === 'approved'
                  ? 'Approve PO'
                  : st === 'sent'
                  ? 'Mark as Sent'
                  : st === 'closed'
                  ? 'Close PO'
                  : st === 'cancelled'
                  ? 'Cancel PO'
                  : `Mark ${PO_STATUS_LABELS[st]}`}
              </Button>
            ))}
          </div>
        </div>
      )}

      {po.status === 'cancelled' && po.cancelReason && (
        <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
          Cancellation reason: {po.cancelReason}
        </div>
      )}

      {/* Printable PO Body */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-6">
        <div className="grid sm:grid-cols-3 gap-6 pb-5 border-b border-[#E2E8F0] text-sm">
          <div>
            <div className="text-xs text-[#64748B] mb-1">Supplier</div>
            <Link to={`/suppliers/${po.supplierId}`} className="font-semibold text-[#0F172A] hover:text-[#1D4ED8]">
              {po.supplierName}
            </Link>
            {supplier?.contactPerson && <div className="text-xs text-[#475569] mt-0.5">{supplier.contactPerson}</div>}
            {supplier?.email && <div className="text-xs text-[#64748B]">{supplier.email}</div>}
          </div>
          <div>
            <div className="text-xs text-[#64748B] mb-1">Dates</div>
            <div className="text-xs text-[#0F172A] tabular-nums">Ordered: {formatDate(po.orderDate)}</div>
            <div className={`text-xs tabular-nums mt-0.5 ${delayed ? 'text-[#B91C1C] font-medium' : 'text-[#475569]'}`}>
              Expected: {formatDate(po.expectedDeliveryDate)}
            </div>
            {po.actualDeliveryDate && (
              <div className="text-xs text-[#15803D] tabular-nums mt-0.5">Delivered: {formatDate(po.actualDeliveryDate)}</div>
            )}
          </div>
          <div className="sm:text-right">
            <div className="text-xs text-[#64748B] mb-1">Order Total</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
              {formatCurrency(po.grandTotal, data.business.currency)}
            </div>
            <div className="text-xs text-[#64748B]">{supplier?.paymentTerms || ''}</div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="text-left px-4 py-2.5">SKU</th>
                <th className="text-left px-4 py-2.5">Product</th>
                <th className="text-right px-3 py-2.5">Ordered</th>
                <th className="text-right px-3 py-2.5">Received</th>
                <th className="text-right px-3 py-2.5">Damaged</th>
                <th className="text-right px-3 py-2.5">Remaining</th>
                <th className="text-right px-3 py-2.5">Unit Price</th>
                <th className="text-right px-4 py-2.5">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {items.map((item) => {
                const rem = Math.max(0, item.orderedQty - (item.receivedQty + item.damagedQty + (item.missingQty || 0)));
                return (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#475569]">{item.sku}</td>
                    <td className="px-4 py-3 text-[#0F172A]">{item.productName}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{item.orderedQty} {item.unit}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#15803D]">{item.receivedQty}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#B45309]">{item.damagedQty}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475569]">{rem}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">{formatCurrency(item.unitPrice, data.business.currency)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium">{formatCurrency(item.lineTotal, data.business.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-[#E2E8F0]">
          <div className="text-xs text-[#475569] leading-relaxed">
            <div className="font-semibold text-[#0F172A] mb-1">Notes</div>
            {po.notes || 'No notes provided.'}
          </div>
          <div className="space-y-1.5 text-sm sm:max-w-xs sm:ml-auto w-full">
            <div className="flex justify-between text-[#475569]"><span>Subtotal</span><span className="font-mono tabular-nums">{formatCurrency(po.subtotal, data.business.currency)}</span></div>
            <div className="flex justify-between text-[#475569]"><span>Discount</span><span className="font-mono tabular-nums">-{formatCurrency(po.discountTotal, data.business.currency)}</span></div>
            <div className="flex justify-between text-[#475569]"><span>Tax</span><span className="font-mono tabular-nums">{formatCurrency(po.taxTotal, data.business.currency)}</span></div>
            <div className="flex justify-between pt-2 border-t border-[#E2E8F0] font-bold text-[#0F172A]"><span>Grand Total</span><span className="font-mono tabular-nums">{formatCurrency(po.grandTotal, data.business.currency)}</span></div>
          </div>
        </div>
      </div>

      {/* Linked Records & Activity Timeline */}
      <div className="grid lg:grid-cols-3 gap-5 no-print">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">Goods Receipts ({grns.length})</h3>
          {grns.length === 0 ? (
            <p className="text-xs text-[#64748B]">No deliveries recorded for this order yet.</p>
          ) : (
            grns.map((g) => (
              <div key={g.id} className="text-xs border-b last:border-b-0 border-[#F1F5F9] pb-2.5">
                <div className="font-mono font-medium text-[#0F172A]">{g.grnNumber}</div>
                <div className="text-[#475569] mt-0.5 tabular-nums">
                  {formatDate(g.receivedDate)} · {g.totalReceivedQty} recv / {g.totalDamagedQty} dmg
                </div>
                <div className="text-[#64748B]">Verified by {g.verifiedBy}</div>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">Linked Invoices ({invoices.length})</h3>
          {invoices.length === 0 ? (
            <p className="text-xs text-[#64748B]">No supplier invoices linked yet.</p>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="text-xs border-b last:border-b-0 border-[#F1F5F9] pb-2.5 flex justify-between">
                <div>
                  <div className="font-mono font-medium text-[#0F172A]">{inv.invoiceNumber}</div>
                  <div className="text-[#64748B]">Due {formatDate(inv.dueDate)}</div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[#0F172A] font-medium">{formatCurrency(inv.amount, data.business.currency)}</div>
                  <div className="text-[#64748B]">Bal {formatCurrency(inv.balance, data.business.currency)}</div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">Activity Timeline</h3>
          {logs.length === 0 ? (
            <p className="text-xs text-[#64748B]">No activity entries recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {logs.map((l) => (
                <div key={l.id} className="text-xs border-b last:border-b-0 border-[#F1F5F9] pb-2.5">
                  <div className="font-medium text-[#0F172A]">{l.action}</div>
                  {l.details && <div className="text-[#475569] mt-0.5">{l.details}</div>}
                  <div className="text-[#64748B] mt-0.5">{l.actorName} · {formatDateTime(l.createdAt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cancel PO Modal */}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Purchase Order" maxWidth="max-w-md">
        <div className="space-y-4">
          <Textarea
            label="Cancellation Reason"
            placeholder="Explain why this order is being cancelled..."
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Back</Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!cancelReason.trim()) {
                  notify('Please enter a cancellation reason.', 'error');
                  return;
                }
                await transitionPOStatus(po.id, 'cancelled', cancelReason.trim());
                setCancelOpen(false);
              }}
            >
              Confirm Cancellation
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await deleteDraftPO(po.id);
          navigate('/purchase-orders');
        }}
        title="Delete draft purchase order?"
        message={`Draft ${po.poNumber} and its line items will be permanently removed.`}
        confirmLabel="Delete Draft"
      />
    </div>
  );
}
