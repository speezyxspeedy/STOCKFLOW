import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, Edit2, Plus, RotateCcw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeSupplierMetrics,
  formatCurrency,
  formatDate,
  formatFileSize,
  hasPermission,
  PO_STATUS_LABELS,
  PO_STATUS_TONES,
} from '../lib/calculations';
import { supplierSchema } from '../lib/validation';
import { Supplier } from '../types';
import { Button, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Pagination, Select, Textarea } from '../components/ui/Primitives';

function SupplierFormModal({
  open,
  onClose,
  supplier,
}: {
  open: boolean;
  onClose: () => void;
  supplier?: Supplier | null;
}) {
  const { saveSupplier, notify } = useApp();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: supplier?.name || '',
    companyName: supplier?.companyName || '',
    contactPerson: supplier?.contactPerson || '',
    phone: supplier?.phone || '',
    email: supplier?.email || '',
    address: supplier?.address || '',
    gstin: supplier?.gstin || '',
    categoriesText: (supplier?.categories || []).join(', '),
    paymentTerms: supplier?.paymentTerms || 'Net 30',
    notes: supplier?.notes || '',
    status: supplier?.status || ('active' as const),
  });

  React.useEffect(() => {
    setForm({
      name: supplier?.name || '',
      companyName: supplier?.companyName || '',
      contactPerson: supplier?.contactPerson || '',
      phone: supplier?.phone || '',
      email: supplier?.email || '',
      address: supplier?.address || '',
      gstin: supplier?.gstin || '',
      categoriesText: (supplier?.categories || []).join(', '),
      paymentTerms: supplier?.paymentTerms || 'Net 30',
      notes: supplier?.notes || '',
      status: supplier?.status || 'active',
    });
    setErrors({});
  }, [supplier, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const categories = form.categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const parsed = supplierSchema.safeParse({
      name: form.name,
      companyName: form.companyName,
      contactPerson: form.contactPerson,
      phone: form.phone,
      email: form.email,
      address: form.address,
      gstin: form.gstin,
      categories,
      paymentTerms: form.paymentTerms,
      notes: form.notes,
      status: form.status,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        if (i.path[0]) next[String(i.path[0])] = i.message;
      });
      setErrors(next);
      return;
    }
    setSaving(true);
    try {
      await saveSupplier(parsed.data, supplier?.id);
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save supplier.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier ? 'Edit Supplier' : 'Add Supplier'}
      description="Maintain accurate vendor contact details, terms, and product categories."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <Input label="Supplier Display Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
          <Input label="Legal Company Name" required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} error={errors.companyName} />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <Input label="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <Select label="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}>
            <option value="Due on Receipt">Due on Receipt</option>
            <option value="Net 15">Net 15</option>
            <option value="Net 30">Net 30</option>
            <option value="Net 45">Net 45</option>
            <option value="Net 60">Net 60</option>
          </Select>
          <Input label="GSTIN / Tax ID (optional)" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
          <Input label="Categories (comma separated)" placeholder="Fasteners, Valves" value={form.categoriesText} onChange={(e) => setForm({ ...form, categoriesText: e.target.value })} />
        </div>
        <Input label="Business Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <Textarea label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : supplier ? 'Save Changes' : 'Add Supplier'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function SuppliersListPage() {
  const { data, activeRole, archiveSupplier, notify } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('active');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Supplier | null>(null);
  const pageSize = 10;

  const canEdit = hasPermission(activeRole, 'manage_suppliers');

  const categories = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    data.suppliers.forEach((s) => (s.categories || []).forEach((c) => set.add(c)));
    return Array.from(set).sort();
  }, [data]);

  const enriched = useMemo(() => {
    if (!data) return [];
    return data.suppliers
      .filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && !(s.categories || []).includes(categoryFilter)) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.companyName.toLowerCase().includes(q) ||
            (s.contactPerson || '').toLowerCase().includes(q) ||
            (s.email || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .map((s) => ({ supplier: s, metrics: computeSupplierMetrics(s, data.purchaseOrders, data.invoices) }));
  }, [data, search, statusFilter, categoryFilter]);

  if (!data) return null;
  const totalPages = Math.max(1, Math.ceil(enriched.length / pageSize));
  const pageItems = enriched.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        subtitle={`${data.suppliers.length} suppliers in directory · Purchase totals and balances calculated live`}
        actions={
          canEdit ? (
            <Button
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Add Supplier
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search suppliers..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
            {(['active', 'archived', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  statusFilter === st ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-lg text-[#334155]"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {enriched.length === 0 ? (
        <EmptyState
          title="No suppliers match your filters"
          description="Add your first supplier or adjust the search and status filter."
          action={
            canEdit ? (
              <Button
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                Add Supplier
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">Supplier</th>
                  <th className="text-left px-4 py-3">Contact</th>
                  <th className="text-left px-4 py-3">Categories</th>
                  <th className="text-left px-4 py-3">Terms</th>
                  <th className="text-right px-4 py-3">Purchase Value</th>
                  <th className="text-right px-4 py-3">Pending</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageItems.map(({ supplier: s, metrics: m }) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3">
                      <Link to={`/suppliers/${s.id}`} className="font-medium text-[#0F172A] hover:text-[#1D4ED8]">
                        {s.companyName}
                      </Link>
                      {s.gstin && <div className="text-[11px] font-mono text-[#64748B]">{s.gstin}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">
                      <div>{s.contactPerson || '—'}</div>
                      <div className="text-[#64748B]">{s.email || s.phone || ''}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{(s.categories || []).join(' · ') || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#475569] whitespace-nowrap">{s.paymentTerms}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                      {formatCurrency(m.totalPurchaseValue, data.business.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                      {formatCurrency(m.pendingPayments, data.business.currency)}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">
                      <span className={s.status === 'active' ? 'text-[#15803D] font-medium' : 'text-[#64748B]'}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(s);
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                              title="Edit supplier"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(s)}
                              className="p-1.5 rounded text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                              title={s.status === 'active' ? 'Archive supplier' : 'Restore supplier'}
                            >
                              {s.status === 'active' ? <Archive className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} totalItems={enriched.length} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}

      <SupplierFormModal open={modalOpen} onClose={() => setModalOpen(false)} supplier={editing} />
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (!archiveTarget) return;
          try {
            await archiveSupplier(archiveTarget.id, archiveTarget.status === 'active');
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Action failed.', 'error');
          } finally {
            setArchiveTarget(null);
          }
        }}
        title={archiveTarget?.status === 'active' ? 'Archive supplier?' : 'Restore supplier?'}
        message={
          archiveTarget?.status === 'active'
            ? `${archiveTarget.companyName} will be moved to archived suppliers. Existing purchase orders and invoices remain preserved.`
            : `${archiveTarget?.companyName} will be restored to active status.`
        }
        confirmLabel={archiveTarget?.status === 'active' ? 'Archive' : 'Restore'}
        danger={archiveTarget?.status === 'active'}
      />
    </div>
  );
}

export function SupplierProfilePage() {
  const { id } = useParams();
  const { data, activeRole } = useApp();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);

  const supplier = data?.suppliers.find((s) => s.id === id);
  if (!data) return null;
  if (!supplier) {
    return (
      <EmptyState
        title="Supplier not found"
        description="This supplier record may have been removed or belongs to another workspace."
        action={<Button onClick={() => navigate('/suppliers')}>Back to Suppliers</Button>}
      />
    );
  }

  const metrics = computeSupplierMetrics(supplier, data.purchaseOrders, data.invoices);
  const pos = data.purchaseOrders.filter((p) => p.supplierId === supplier.id);
  const docs = data.documents.filter((d) => d.linkedType === 'supplier' && d.linkedId === supplier.id);
  const canEdit = hasPermission(activeRole, 'manage_suppliers');

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Link to="/suppliers" className="inline-flex items-center gap-1 hover:text-[#0F172A]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Suppliers
        </Link>
        <span>/</span>
        <span className="text-[#0F172A]">{supplier.companyName}</span>
      </div>

      <PageHeader
        title={supplier.companyName}
        subtitle={`${supplier.paymentTerms} · ${supplier.status === 'active' ? 'Active' : 'Archived'}${supplier.gstin ? ` · ${supplier.gstin}` : ''}`}
        actions={
          <>
            {canEdit && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Edit2 className="w-4 h-4" />
                Edit Profile
              </Button>
            )}
            {hasPermission(activeRole, 'manage_pos') && (
              <Link to={`/purchase-orders/new?supplierId=${supplier.id}`}>
                <Button>
                  <Plus className="w-4 h-4" />
                  Create PO
                </Button>
              </Link>
            )}
          </>
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B]">Total Purchase Value</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5 text-[#0F172A]">
            {formatCurrency(metrics.totalPurchaseValue, data.business.currency)}
          </div>
          <div className="text-xs text-[#64748B] mt-1">{metrics.totalOrders} orders</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B]">Pending Payments</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5 text-[#0F172A]">
            {formatCurrency(metrics.pendingPayments, data.business.currency)}
          </div>
          <div className="text-xs text-[#64748B] mt-1">Across linked invoices</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B]">On-Time Delivery Rate</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5 text-[#0F172A]">
            {metrics.onTimeDeliveries + metrics.delayedDeliveries > 0 ? `${metrics.onTimeRate}%` : '—'}
          </div>
          <div className="text-xs text-[#64748B] mt-1">
            {metrics.onTimeDeliveries} on-time · {metrics.delayedDeliveries} delayed
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs text-[#64748B]">Average Delay</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1.5 text-[#0F172A]">
            {metrics.avgDelayDays > 0 ? `${metrics.avgDelayDays} days` : '0 days'}
          </div>
          <div className="text-xs text-[#64748B] mt-1">Completion rate {metrics.completionRate}%</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Contact Details</h2>
          <dl className="space-y-2.5 text-xs">
            <div><dt className="text-[#64748B]">Contact Person</dt><dd className="text-[#0F172A] font-medium mt-0.5">{supplier.contactPerson || '—'}</dd></div>
            <div><dt className="text-[#64748B]">Email</dt><dd className="text-[#0F172A] mt-0.5">{supplier.email || '—'}</dd></div>
            <div><dt className="text-[#64748B]">Phone</dt><dd className="text-[#0F172A] mt-0.5">{supplier.phone || '—'}</dd></div>
            <div><dt className="text-[#64748B]">Address</dt><dd className="text-[#0F172A] mt-0.5">{supplier.address || '—'}</dd></div>
            <div><dt className="text-[#64748B]">Categories</dt><dd className="text-[#0F172A] mt-0.5">{(supplier.categories || []).join(' · ') || '—'}</dd></div>
            {supplier.notes && <div><dt className="text-[#64748B]">Notes</dt><dd className="text-[#475569] mt-0.5 leading-relaxed">{supplier.notes}</dd></div>}
          </dl>

          <div className="pt-4 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-[#0F172A]">Attached Documents</h3>
              <Link to="/documents" className="text-xs text-[#1D4ED8] hover:underline">Manage</Link>
            </div>
            {docs.length === 0 ? (
              <p className="text-xs text-[#64748B]">No quotations or documents linked yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[#334155]">{d.name}</span>
                    <span className="text-[#64748B] shrink-0 font-mono">{formatFileSize(d.sizeBytes)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-sm font-semibold text-[#0F172A]">Purchase History ({pos.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-2.5">PO Number</th>
                  <th className="text-left px-4 py-2.5">Order Date</th>
                  <th className="text-left px-4 py-2.5">Expected</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-right px-5 py-2.5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#64748B]">
                      No purchase orders placed with this supplier yet.
                    </td>
                  </tr>
                ) : (
                  pos.map((po) => (
                    <tr key={po.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-mono font-medium">
                        <Link to={`/purchase-orders/${po.id}`} className="text-[#1D4ED8] hover:underline">
                          {po.poNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">{formatDate(po.orderDate)}</td>
                      <td className="px-4 py-3 text-xs text-[#475569] tabular-nums">{formatDate(po.expectedDeliveryDate)}</td>
                      <td className={`px-4 py-3 text-xs font-medium ${PO_STATUS_TONES[po.status]}`}>
                        {PO_STATUS_LABELS[po.status]}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatCurrency(po.grandTotal, data.business.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <SupplierFormModal open={editOpen} onClose={() => setEditOpen(false)} supplier={supplier} />
    </div>
  );
}
