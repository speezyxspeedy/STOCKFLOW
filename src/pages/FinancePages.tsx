import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Download, Plus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeInvoiceStatus,
  formatCurrency,
  formatDate,
  hasPermission,
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_TONES,
  PAYMENT_METHOD_LABELS,
} from '../lib/calculations';
import { exportToCSV } from '../lib/export';
import { invoiceSchema, paymentSchema } from '../lib/validation';
import { PaymentMethod, SupplierInvoice } from '../types';
import { Button, EmptyState, Input, Modal, PageHeader, Pagination, Select, Textarea } from '../components/ui/Primitives';

export function InvoicesPage() {
  const { data, activeRole, createInvoice, recordPayment, notify } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [invModal, setInvModal] = useState(false);
  const [payTarget, setPayTarget] = useState<SupplierInvoice | null>(null);
  const pageSize = 10;

  const [invForm, setInvForm] = useState({
    invoiceNumber: '',
    poId: '',
    invoiceDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    amount: 0,
    notes: '',
  });
  const [payForm, setPayForm] = useState({
    amount: 0,
    paymentDate: new Date().toISOString().slice(0, 10),
    method: 'bank_transfer' as PaymentMethod,
    reference: '',
    notes: '',
  });

  const canManage = hasPermission(activeRole, 'manage_invoices');

  const computed = useMemo(() => {
    if (!data) return [];
    return data.invoices
      .map((inv) => {
        const calc = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
        return { ...inv, balance: calc.balance, status: calc.status };
      })
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            inv.invoiceNumber.toLowerCase().includes(q) ||
            (inv.poNumber || '').toLowerCase().includes(q) ||
            (inv.supplierName || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [data, search, statusFilter]);

  if (!data) return null;

  const totals = computed.reduce(
    (acc, i) => ({
      billed: acc.billed + i.amount,
      paid: acc.paid + i.amountPaid,
      outstanding: acc.outstanding + i.balance,
    }),
    { billed: 0, paid: 0, outstanding: 0 }
  );

  const totalPages = Math.max(1, Math.ceil(computed.length / pageSize));
  const pageItems = computed.slice((page - 1) * pageSize, page * pageSize);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = invoiceSchema.safeParse({ ...invForm, amount: Number(invForm.amount) });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check invoice fields.', 'error');
      return;
    }
    try {
      await createInvoice(parsed.data);
      setInvModal(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create invoice.', 'error');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const parsed = paymentSchema.safeParse({
      invoiceId: payTarget.id,
      amount: Number(payForm.amount),
      paymentDate: payForm.paymentDate,
      method: payForm.method,
      reference: payForm.reference,
      notes: payForm.notes,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check payment details.', 'error');
      return;
    }
    try {
      await recordPayment(parsed.data);
      setPayTarget(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record payment.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supplier Invoices"
        subtitle="Bookkeeping record of supplier bills linked to purchase orders. No live bank transfers are executed."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                exportToCSV(
                  'stockflow-invoices',
                  ['Invoice #', 'PO #', 'Supplier', 'Invoice Date', 'Due Date', 'Amount', 'Paid', 'Balance', 'Status'],
                  computed.map((i) => [
                    i.invoiceNumber,
                    i.poNumber || '',
                    i.supplierName || '',
                    i.invoiceDate,
                    i.dueDate,
                    i.amount.toFixed(2),
                    i.amountPaid.toFixed(2),
                    i.balance.toFixed(2),
                    INVOICE_STATUS_LABELS[i.status],
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            {canManage && (
              <Button
                onClick={() => {
                  const firstPO = data.purchaseOrders[0];
                  setInvForm({
                    invoiceNumber: '',
                    poId: firstPO?.id || '',
                    invoiceDate: new Date().toISOString().slice(0, 10),
                    dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                    amount: firstPO?.grandTotal || 0,
                    notes: '',
                  });
                  setInvModal(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Record Invoice
              </Button>
            )}
          </>
        }
      />

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Total Invoiced</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1 text-[#0F172A]">
            {formatCurrency(totals.billed, data.business.currency)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Recorded Paid</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1 text-[#15803D]">
            {formatCurrency(totals.paid, data.business.currency)}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-4">
          <div className="text-xs text-[#64748B]">Remaining Balance</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-1 text-[#B91C1C]">
            {formatCurrency(totals.outstanding, data.business.currency)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice, PO, supplier..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          {(['all', 'unpaid', 'partially_paid', 'overdue', 'paid'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                statusFilter === st ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569]'
              }`}
            >
              {st === 'all' ? 'All' : INVOICE_STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {computed.length === 0 ? (
        <EmptyState
          title="No supplier invoices recorded"
          description="Link supplier bills to purchase orders to track due dates and payment balances."
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">Invoice #</th>
                  <th className="text-left px-4 py-3">PO #</th>
                  <th className="text-left px-4 py-3">Supplier</th>
                  <th className="text-left px-4 py-3">Due Date</th>
                  <th className="text-right px-4 py-3">Amount</th>
                  <th className="text-right px-4 py-3">Paid</th>
                  <th className="text-right px-4 py-3">Balance</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-5 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageItems.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono font-medium text-[#0F172A]">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link to={`/purchase-orders/${inv.poId}`} className="text-[#1D4ED8] hover:underline">
                        {inv.poNumber || 'PO'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{inv.supplierName}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[#475569]">{formatDate(inv.dueDate)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCurrency(inv.amount, data.business.currency)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">{formatCurrency(inv.amountPaid, data.business.currency)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium">{formatCurrency(inv.balance, data.business.currency)}</td>
                    <td className={`px-4 py-3 text-xs font-medium ${INVOICE_STATUS_TONES[inv.status]}`}>
                      {INVOICE_STATUS_LABELS[inv.status]}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {canManage && inv.balance > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPayTarget(inv);
                            setPayForm({
                              amount: inv.balance,
                              paymentDate: new Date().toISOString().slice(0, 10),
                              method: 'bank_transfer',
                              reference: '',
                              notes: '',
                            });
                          }}
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Record Payment
                        </Button>
                      ) : (
                        <span className="text-xs text-[#64748B]">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} totalItems={computed.length} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}

      <Modal open={invModal} onClose={() => setInvModal(false)} title="Record Supplier Invoice">
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <Input label="Invoice Number" required value={invForm.invoiceNumber} onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })} />
          <Select
            label="Linked Purchase Order"
            required
            value={invForm.poId}
            onChange={(e) => {
              const po = data.purchaseOrders.find((p) => p.id === e.target.value);
              setInvForm({ ...invForm, poId: e.target.value, amount: po ? po.grandTotal : invForm.amount });
            }}
          >
            <option value="">Select purchase order...</option>
            {data.purchaseOrders.map((po) => (
              <option key={po.id} value={po.id}>
                {po.poNumber} — {po.supplierName} ({formatCurrency(po.grandTotal, data.business.currency)})
              </option>
            ))}
          </Select>
          <div className="grid sm:grid-cols-3 gap-3">
            <Input label="Invoice Date" type="date" required value={invForm.invoiceDate} onChange={(e) => setInvForm({ ...invForm, invoiceDate: e.target.value })} />
            <Input label="Due Date" type="date" required value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} />
            <Input label="Invoice Amount" type="number" step="0.01" min="0.01" required value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: Number(e.target.value) })} />
          </div>
          <Textarea label="Notes" value={invForm.notes} onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setInvModal(false)}>Cancel</Button>
            <Button type="submit">Save Invoice</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment — ${payTarget?.invoiceNumber || ''}`}
        description="Log an offline/external payment entry for bookkeeping. No real transfer is initiated."
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="px-3.5 py-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs flex justify-between">
            <span className="text-[#64748B]">Outstanding Balance</span>
            <span className="font-mono font-semibold text-[#0F172A]">
              {formatCurrency(payTarget?.balance || 0, data.business.currency)}
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              label="Payment Amount"
              type="number"
              step="0.01"
              min="0.01"
              max={payTarget?.balance || undefined}
              required
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
            />
            <Input label="Payment Date" type="date" required value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <Select label="Method" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value as PaymentMethod })}>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Input label="Transaction Reference" placeholder="Check #, wire ref..." value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
          </div>
          <Textarea label="Payment Notes" value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button type="submit">Log Payment Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function PaymentsPage() {
  const { data } = useApp();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.payments
      .filter((p) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          (p.invoiceNumber || '').toLowerCase().includes(q) ||
          (p.supplierName || '').toLowerCase().includes(q) ||
          (p.reference || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
  }, [data, search]);

  if (!data) return null;
  const totalPaid = filtered.reduce((sum, p) => sum + p.amount, 0);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment Ledger"
        subtitle="Audit log of recorded supplier payments for bookkeeping and reconciliation."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              exportToCSV(
                'stockflow-payments',
                ['Date', 'Invoice #', 'Supplier', 'Method', 'Reference', 'Amount', 'Recorded By', 'Notes'],
                filtered.map((p) => [
                  p.paymentDate,
                  p.invoiceNumber || '',
                  p.supplierName || '',
                  PAYMENT_METHOD_LABELS[p.method] || p.method,
                  p.reference || '',
                  p.amount.toFixed(2),
                  p.recordedByName || '',
                  p.notes || '',
                ])
              )
            }
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-64">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice, supplier, ref..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
        <div className="text-sm text-[#475569]">
          Total recorded: <strong className="font-mono tabular-nums text-[#0F172A]">{formatCurrency(totalPaid, data.business.currency)}</strong>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No payment entries logged"
          description="Record payments against open invoices from the Supplier Invoices page."
          action={
            <Link to="/invoices">
              <Button variant="outline">Go to Supplier Invoices</Button>
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-3">Date</th>
                  <th className="text-left px-4 py-3">Invoice #</th>
                  <th className="text-left px-4 py-3">Supplier</th>
                  <th className="text-left px-4 py-3">Method</th>
                  <th className="text-left px-4 py-3">Reference</th>
                  <th className="text-left px-4 py-3">Recorded By</th>
                  <th className="text-right px-5 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {pageItems.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 text-xs tabular-nums text-[#475569]">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3 font-mono font-medium text-[#0F172A]">{p.invoiceNumber}</td>
                    <td className="px-4 py-3 text-[#475569]">{p.supplierName}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{PAYMENT_METHOD_LABELS[p.method] || p.method}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#64748B]">{p.reference || '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{p.recordedByName || '—'}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-[#15803D]">
                      {formatCurrency(p.amount, data.business.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} pageSize={pageSize} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
