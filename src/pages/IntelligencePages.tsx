import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Eye, FileText, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeDaysDelay,
  computeInvoiceStatus,
  computeSupplierMetrics,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatFileSize,
  hasPermission,
  isPODelayed,
} from '../lib/calculations';
import { exportToCSV } from '../lib/export';
import { isSafeHttpUrl } from '../lib/validation';
import { DocumentCategory, DocumentLinkedType, DocumentRecord } from '../types';
import { Button, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Select } from '../components/ui/Primitives';

export function PerformancePage() {
  const { data } = useApp();
  const [selectedProductId, setSelectedProductId] = useState('');

  const scorecards = useMemo(() => {
    if (!data) return [];
    return data.suppliers
      .map((s) => computeSupplierMetrics(s, data.purchaseOrders, data.invoices))
      .filter((m) => m.totalOrders > 0)
      .sort((a, b) => b.totalPurchaseValue - a.totalPurchaseValue);
  }, [data]);

  const priceHistory = useMemo(() => {
    if (!data) return [];
    const prodId = selectedProductId || data.products[0]?.id;
    const poMap = new Map(data.purchaseOrders.map((p) => [p.id, p]));
    return data.purchaseOrderItems
      .filter((i) => i.productId === prodId && poMap.has(i.poId))
      .map((i) => {
        const po = poMap.get(i.poId)!;
        return { date: po.orderDate, price: i.unitPrice, poNumber: po.poNumber };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data, selectedProductId]);

  if (!data) return null;

  const activeProd = data.products.find((p) => p.id === (selectedProductId || data.products[0]?.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supplier Performance Scorecards"
        subtitle="Metrics derived directly from recorded purchase orders, expected dates, and confirmed goods receipts."
      />

      {scorecards.length === 0 ? (
        <EmptyState title="No supplier performance data yet" description="Create and receive purchase orders to compute delivery reliability and completion rates." />
      ) : (
        <>
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[#0F172A]">On-Time vs Delayed Deliveries</h2>
              <p className="text-xs text-[#64748B] mb-4">Evaluated strictly from delivered and overdue open POs</p>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={scorecards} margin={{ top: 8, right: 8, left: 0, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="supplierName" tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-12} textAnchor="end" />
                    <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }} />
                    <Bar dataKey="onTimeDeliveries" name="On Time" fill="#16A34A" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="delayedDeliveries" name="Delayed" fill="#DC2626" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">Unit Price History</h2>
                  <p className="text-xs text-[#64748B]">{activeProd?.sku || 'Select SKU'}</p>
                </div>
                <select
                  value={selectedProductId || data.products[0]?.id || ''}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="max-w-[180px] text-xs px-2 py-1 border border-[#E2E8F0] rounded bg-white"
                >
                  {data.products.map((p) => (
                    <option key={p.id} value={p.id}>{p.sku}</option>
                  ))}
                </select>
              </div>
              {priceHistory.length < 1 ? (
                <div className="h-[220px] flex items-center justify-center text-xs text-[#64748B]">
                  No PO history recorded for this SKU yet.
                </div>
              ) : (
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={priceHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="date" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                      <Tooltip formatter={(v) => formatCurrency(Number(v), data.business.currency)} />
                      <Line type="monotone" dataKey="price" stroke="#1D4ED8" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="text-left px-5 py-3">Supplier</th>
                    <th className="text-right px-4 py-3">Orders</th>
                    <th className="text-right px-4 py-3">Completed</th>
                    <th className="text-right px-4 py-3">On Time</th>
                    <th className="text-right px-4 py-3">Delayed</th>
                    <th className="text-right px-4 py-3">Avg Delay</th>
                    <th className="text-right px-4 py-3">Completion Rate</th>
                    <th className="text-right px-5 py-3">Purchase Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {scorecards.map((s) => (
                    <tr key={s.supplierId} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-medium">
                        <Link to={`/suppliers/${s.supplierId}`} className="text-[#0F172A] hover:text-[#1D4ED8]">
                          {s.supplierName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{s.totalOrders}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{s.completedOrders}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">{s.onTimeDeliveries}</td>
                      <td className={`px-4 py-3 text-right font-mono tabular-nums ${s.delayedDeliveries > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'}`}>{s.delayedDeliveries}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{s.avgDelayDays} d</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{s.completionRate}%</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatCurrency(s.totalPurchaseValue, data.business.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function DocumentsPage() {
  const { data, activeRole, uploadDocument, deleteDocument, notify } = useApp();
  const [catFilter, setCatFilter] = useState('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [delTarget, setDelTarget] = useState<DocumentRecord | null>(null);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('quotation');
  const [linkedType, setLinkedType] = useState<DocumentLinkedType>('supplier');
  const [linkedId, setLinkedId] = useState('');

  const canManage = hasPermission(activeRole, 'manage_documents');

  const docs = useMemo(() => {
    if (!data) return [];
    return data.documents.filter((d) => catFilter === 'all' || d.category === catFilter);
  }, [data, catFilter]);

  if (!data) return null;

  const linkOptions =
    linkedType === 'supplier'
      ? data.suppliers.map((s) => ({ id: s.id, label: s.companyName }))
      : linkedType === 'purchase_order'
      ? data.purchaseOrders.map((p) => ({ id: p.id, label: p.poNumber }))
      : linkedType === 'grn'
      ? data.goodsReceipts.map((g) => ({ id: g.id, label: g.grnNumber }))
      : linkedType === 'invoice'
      ? data.invoices.map((i) => ({ id: i.id, label: i.invoiceNumber }))
      : [];

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      notify('Choose a file to upload.', 'error');
      return;
    }
    const label = linkOptions.find((x) => x.id === linkedId)?.label || '';
    setUploading(true);
    try {
      await uploadDocument({ file, category, linkedType, linkedId, linkedLabel: label });
      setUploadOpen(false);
      setFile(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Vault"
        subtitle="Store supplier quotations, PO copies, invoices, and delivery receipts with tenant-isolated access."
        actions={
          canManage ? (
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="w-4 h-4" />
              Upload Document
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg w-fit">
        {[
          { k: 'all', l: 'All' },
          { k: 'quotation', l: 'Quotations' },
          { k: 'purchase_order', l: 'Purchase Orders' },
          { k: 'invoice', l: 'Invoices' },
          { k: 'delivery_receipt', l: 'Delivery Receipts' },
          { k: 'other', l: 'Other' },
        ].map((c) => (
          <button
            key={c.k}
            type="button"
            onClick={() => setCatFilter(c.k)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              catFilter === c.k ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
            }`}
          >
            {c.l}
          </button>
        ))}
      </div>

      {docs.length === 0 ? (
        <EmptyState title="No documents uploaded" description="Upload quotations, invoices, or signed delivery slips to keep records linked." />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">Document Name</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Linked Record</th>
                  <th className="text-right px-4 py-3">Size</th>
                  <th className="text-left px-4 py-3">Uploaded</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {docs.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 flex items-center gap-2 font-medium text-[#0F172A]">
                      <FileText className="w-4 h-4 text-[#64748B] shrink-0" />
                      <span className="truncate max-w-xs">{d.name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-[#475569]">{d.category.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{d.linkedLabel || d.linkedType}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[#64748B] tabular-nums">{formatFileSize(d.sizeBytes)}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{formatDate(d.createdAt)} · {d.uploadedByName || 'Member'}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setPreviewDoc(d)} className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer" title="Preview">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {isSafeHttpUrl(d.downloadUrl) && (
                          <a href={d.downloadUrl} download={d.name} className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]" title="Download">
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {hasPermission(activeRole, 'manage_suppliers') && (
                          <button type="button" onClick={() => setDelTarget(d)} className="p-1.5 rounded text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Document">
        <form onSubmit={handleUpload} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#334155]">Select File (PDF, PNG, JPG, WebP, CSV, Excel · max 20 MB)</label>
            <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.xls" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs text-[#475569]" required />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
              <option value="quotation">Supplier Quotation</option>
              <option value="purchase_order">Purchase Order Copy</option>
              <option value="invoice">Supplier Invoice</option>
              <option value="delivery_receipt">Delivery Receipt</option>
              <option value="other">Other</option>
            </Select>
            <Select
              label="Link To"
              value={linkedType}
              onChange={(e) => {
                setLinkedType(e.target.value as DocumentLinkedType);
                setLinkedId('');
              }}
            >
              <option value="supplier">Supplier</option>
              <option value="purchase_order">Purchase Order</option>
              <option value="grn">Goods Receipt</option>
              <option value="invoice">Invoice</option>
              <option value="none">Unlinked</option>
            </Select>
          </div>
          {linkedType !== 'none' && (
            <Select label="Select Record" value={linkedId} onChange={(e) => setLinkedId(e.target.value)}>
              <option value="">Choose record...</option>
              {linkOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </Select>
          )}
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(previewDoc)} onClose={() => setPreviewDoc(null)} title={previewDoc?.name || 'Preview'} maxWidth="max-w-xl">
        <div className="space-y-4 text-sm text-[#475569]">
          <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] p-3.5 rounded-lg border border-[#E2E8F0]">
            <div><span className="text-[#64748B]">Category:</span> <strong className="capitalize text-[#0F172A]">{previewDoc?.category.replace('_', ' ')}</strong></div>
            <div><span className="text-[#64748B]">Size:</span> <strong className="font-mono text-[#0F172A]">{formatFileSize(previewDoc?.sizeBytes || 0)}</strong></div>
            <div><span className="text-[#64748B]">Linked:</span> <strong className="text-[#0F172A]">{previewDoc?.linkedLabel || 'None'}</strong></div>
            <div><span className="text-[#64748B]">Uploaded by:</span> <strong className="text-[#0F172A]">{previewDoc?.uploadedByName || '—'}</strong></div>
          </div>
          {previewDoc?.downloadUrl && isSafeHttpUrl(previewDoc.downloadUrl) && previewDoc.mimeType.startsWith('image/') ? (
            <img src={previewDoc.downloadUrl} alt={previewDoc.name} className="w-full rounded-lg border border-[#E2E8F0]" />
          ) : (
            <p className="text-xs text-[#64748B]">
              {previewDoc?.downloadUrl
                ? 'Use the download button to inspect this document in your viewer.'
                : 'This is a sample metadata entry in the Northstar demo vault. Upload any local PDF or image to preview it.'}
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onClose={() => setDelTarget(null)}
        onConfirm={async () => {
          if (delTarget) await deleteDocument(delTarget.id);
          setDelTarget(null);
        }}
        title="Delete document?"
        message={`Remove ${delTarget?.name} from the Document Vault permanently?`}
        confirmLabel="Delete"
      />
    </div>
  );
}

const CAT_COLORS = ['#1D4ED8', '#0F172A', '#3B82F6', '#64748B', '#0EA5E9', '#16A34A', '#D97706'];

export function ReportsPage() {
  const { data } = useApp();
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const report = useMemo(() => {
    if (!data) return null;
    const pos = data.purchaseOrders.filter((p) => {
      if (p.status === 'cancelled') return false;
      if (fromDate && p.orderDate < fromDate) return false;
      if (toDate && p.orderDate > toDate) return false;
      return true;
    });

    const monthlyMap = new Map<string, number>();
    const supplierSpendMap = new Map<string, number>();
    for (const po of pos) {
      const m = po.orderDate.slice(0, 7);
      monthlyMap.set(m, Math.round(((monthlyMap.get(m) || 0) + po.grandTotal) * 100) / 100);
      supplierSpendMap.set(po.supplierName, Math.round(((supplierSpendMap.get(po.supplierName) || 0) + po.grandTotal) * 100) / 100);
    }

    const monthly = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, spend]) => ({ month, spend }));

    const supplierSpend = Array.from(supplierSpendMap.entries())
      .map(([name, spend]) => ({ name, spend }))
      .sort((a, b) => b.spend - a.spend);

    const poIds = new Set(pos.map((p) => p.id));
    const prodCatMap = new Map(data.products.map((p) => [p.id, p.category || 'General']));
    const catSpendMap = new Map<string, number>();
    for (const item of data.purchaseOrderItems) {
      if (!poIds.has(item.poId)) continue;
      const cat = (item.productId && prodCatMap.get(item.productId)) || 'Other';
      catSpendMap.set(cat, Math.round(((catSpendMap.get(cat) || 0) + item.lineTotal) * 100) / 100);
    }
    const categoryDist = Array.from(catSpendMap.entries()).map(([name, value]) => ({ name, value }));

    const outstandingInvoices = data.invoices
      .map((inv) => {
        const calc = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
        return { ...inv, ...calc };
      })
      .filter((i) => i.balance > 0);

    const delayedOrders = data.purchaseOrders
      .filter((p) => isPODelayed(p))
      .map((p) => ({ ...p, daysLate: computeDaysDelay(p) }));

    return { pos, monthly, supplierSpend, categoryDist, outstandingInvoices, delayedOrders };
  }, [data, fromDate, toDate]);

  if (!data || !report) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Filtered live from your workspace database with CSV exports."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              exportToCSV(
                'stockflow-purchase-report',
                ['PO #', 'Supplier', 'Order Date', 'Expected Delivery', 'Status', 'Subtotal', 'Discount', 'Tax', 'Grand Total'],
                report.pos.map((p) => [
                  p.poNumber,
                  p.supplierName,
                  p.orderDate,
                  p.expectedDeliveryDate,
                  p.status,
                  p.subtotal.toFixed(2),
                  p.discountTotal.toFixed(2),
                  p.taxTotal.toFixed(2),
                  p.grandTotal.toFixed(2),
                ])
              )
            }
          >
            <Download className="w-4 h-4" />
            Export PO CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 bg-white border border-[#E2E8F0] rounded-xl p-4">
        <span className="text-xs font-medium text-[#475569]">Date range:</span>
        <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" />
        <span className="text-xs text-[#64748B]">to</span>
        <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" />
        {(fromDate || toDate) && (
          <Button size="sm" variant="ghost" onClick={() => { setFromDate(''); setToDate(''); }}>
            Reset
          </Button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-3">Monthly Purchase Report</h2>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v), data.business.currency)} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), data.business.currency)} />
                <Bar dataKey="spend" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-3">Purchase Category Distribution</h2>
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={report.categoryDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={44} outerRadius={78}>
                  {report.categoryDist.map((entry, idx) => (
                    <Cell key={entry.name} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(Number(v), data.business.currency)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2 text-xs">
            {report.categoryDist.slice(0, 6).map((c, idx) => (
              <div key={c.name} className="flex items-center justify-between gap-2">
                <span className="truncate flex items-center gap-1.5 text-[#475569]">
                  <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: CAT_COLORS[idx % CAT_COLORS.length] }} />
                  {c.name}
                </span>
                <span className="font-mono tabular-nums text-[#0F172A]">{formatCompactCurrency(c.value, data.business.currency)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Supplier-Wise Spending</h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                exportToCSV('supplier-spending', ['Supplier', 'Total Spend'], report.supplierSpend.map((s) => [s.name, s.spend.toFixed(2)]))
              }
            >
              CSV
            </Button>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {report.supplierSpend.map((s) => (
              <div key={s.name} className="px-5 py-3 flex justify-between text-sm">
                <span className="text-[#334155]">{s.name}</span>
                <span className="font-mono tabular-nums font-medium text-[#0F172A]">{formatCurrency(s.spend, data.business.currency)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Outstanding Payments ({report.outstandingInvoices.length})</h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                exportToCSV(
                  'outstanding-payments',
                  ['Invoice #', 'Supplier', 'Due Date', 'Balance', 'Status'],
                  report.outstandingInvoices.map((i) => [i.invoiceNumber, i.supplierName || '', i.dueDate, i.balance.toFixed(2), i.status])
                )
              }
            >
              CSV
            </Button>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {report.outstandingInvoices.length === 0 ? (
              <div className="px-5 py-6 text-xs text-[#64748B]">All invoices settled.</div>
            ) : (
              report.outstandingInvoices.map((inv) => (
                <div key={inv.id} className="px-5 py-3 flex justify-between text-sm">
                  <div>
                    <div className="font-mono text-xs font-medium text-[#0F172A]">{inv.invoiceNumber}</div>
                    <div className="text-xs text-[#64748B]">{inv.supplierName} · Due {formatDate(inv.dueDate)}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums font-medium text-[#B91C1C]">
                    {formatCurrency(inv.balance, data.business.currency)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
