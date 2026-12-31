import {
  CurrencyCode,
  InvoiceStatus,
  POStatus,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
  SupplierInvoice,
  UserRole,
} from '../types';

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: Math.abs(amount) >= 100000 ? 'compact' : 'standard',
    maximumFractionDigits: Math.abs(amount) >= 100000 ? 1 : 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const PO_STATUS_LABELS: Record<POStatus, string> = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  sent: 'Sent',
  partially_received: 'Partially Received',
  received: 'Received',
  closed: 'Closed',
  cancelled: 'Cancelled',
};

export const PO_STATUS_TONES: Record<POStatus, string> = {
  draft: 'text-slate-600',
  pending_approval: 'text-amber-700',
  approved: 'text-blue-700',
  sent: 'text-indigo-700',
  partially_received: 'text-amber-700',
  received: 'text-emerald-700',
  closed: 'text-slate-600',
  cancelled: 'text-red-700',
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  unpaid: 'Unpaid',
  partially_paid: 'Partially Paid',
  paid: 'Paid',
  overdue: 'Overdue',
};

export const INVOICE_STATUS_TONES: Record<InvoiceStatus, string> = {
  unpaid: 'text-slate-700',
  partially_paid: 'text-amber-700',
  paid: 'text-emerald-700',
  overdue: 'text-red-700',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Business Owner',
  purchase_manager: 'Purchase Manager',
  accountant: 'Accountant',
  staff: 'Staff',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Bank Transfer',
  check: 'Check',
  cash: 'Cash',
  credit_card: 'Credit Card',
  upi: 'UPI',
  wire: 'Wire Transfer',
};

export const NEXT_PO_TRANSITIONS: Record<POStatus, POStatus[]> = {
  draft: ['pending_approval', 'approved', 'cancelled'],
  pending_approval: ['approved', 'draft', 'cancelled'],
  approved: ['sent', 'cancelled'],
  sent: ['partially_received', 'received', 'cancelled'],
  partially_received: ['received', 'cancelled'],
  received: ['closed'],
  closed: [],
  cancelled: [],
};

export function calculateLineTotals(item: {
  orderedQty: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
}) {
  const gross = Math.max(0, item.orderedQty) * Math.max(0, item.unitPrice);
  const discount = Math.min(gross, Math.max(0, item.discount));
  const taxable = Math.max(0, gross - discount);
  const tax = (taxable * Math.max(0, item.taxRate)) / 100;
  const lineTotal = Math.round((taxable + tax) * 100) / 100;
  return { gross, discount, taxable, tax, lineTotal };
}

export function calculatePOTotals(
  items: Array<{ orderedQty: number; unitPrice: number; taxRate: number; discount: number }>
) {
  let subtotal = 0;
  let taxTotal = 0;
  let discountTotal = 0;

  for (const item of items) {
    const line = calculateLineTotals(item);
    subtotal += line.gross;
    discountTotal += line.discount;
    taxTotal += line.tax;
  }

  subtotal = Math.round(subtotal * 100) / 100;
  discountTotal = Math.round(discountTotal * 100) / 100;
  taxTotal = Math.round(taxTotal * 100) / 100;
  const grandTotal = Math.round((subtotal - discountTotal + taxTotal) * 100) / 100;

  return { subtotal, discountTotal, taxTotal, grandTotal };
}

export function computeInvoiceStatus(
  amount: number,
  amountPaid: number,
  dueDate: string
): { balance: number; status: InvoiceStatus } {
  const balance = Math.max(0, Math.round((amount - amountPaid) * 100) / 100);
  if (balance <= 0.01) {
    return { balance: 0, status: 'paid' };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) {
    return { balance, status: 'overdue' };
  }
  if (amountPaid > 0.01) {
    return { balance, status: 'partially_paid' };
  }
  return { balance, status: 'unpaid' };
}

export function isPODelayed(po: PurchaseOrder): boolean {
  if (['received', 'closed', 'cancelled', 'draft'].includes(po.status)) return false;
  const today = new Date().toISOString().slice(0, 10);
  return po.expectedDeliveryDate < today;
}

export function computeDaysDelay(po: PurchaseOrder): number {
  if (!po.expectedDeliveryDate) return 0;
  const expected = new Date(`${po.expectedDeliveryDate}T00:00:00`).getTime();
  const actual = po.actualDeliveryDate
    ? new Date(`${po.actualDeliveryDate}T00:00:00`).getTime()
    : Date.now();
  const diffDays = Math.round((actual - expected) / (1000 * 60 * 60 * 24));
  return diffDays;
}

export interface SupplierMetrics {
  supplierId: string;
  supplierName: string;
  totalOrders: number;
  completedOrders: number;
  onTimeDeliveries: number;
  delayedDeliveries: number;
  avgDelayDays: number;
  completionRate: number;
  totalPurchaseValue: number;
  pendingPayments: number;
  onTimeRate: number;
}

export function computeSupplierMetrics(
  supplier: Supplier,
  pos: PurchaseOrder[],
  invoices: SupplierInvoice[]
): SupplierMetrics {
  const supplierPOs = pos.filter((p) => p.supplierId === supplier.id && p.status !== 'cancelled');
  const supplierInvoices = invoices.filter((i) => i.supplierId === supplier.id);

  const deliveredPOs = supplierPOs.filter(
    (p) => (p.status === 'received' || p.status === 'closed') && p.actualDeliveryDate
  );

  let onTime = 0;
  let delayed = 0;
  let delaySum = 0;

  for (const po of deliveredPOs) {
    const diff = computeDaysDelay(po);
    if (diff <= 0) {
      onTime += 1;
    } else {
      delayed += 1;
      delaySum += diff;
    }
  }

  // Also count currently overdue open POs as delayed
  const openDelayed = supplierPOs.filter((p) => isPODelayed(p)).length;
  const totalDelayed = delayed + openDelayed;
  const evaluatedCount = onTime + totalDelayed;

  const totalPurchaseValue = supplierPOs.reduce((sum, p) => sum + p.grandTotal, 0);
  const pendingPayments = supplierInvoices.reduce((sum, inv) => {
    const { balance } = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
    return sum + balance;
  }, 0);

  return {
    supplierId: supplier.id,
    supplierName: supplier.companyName || supplier.name,
    totalOrders: supplierPOs.length,
    completedOrders: deliveredPOs.length,
    onTimeDeliveries: onTime,
    delayedDeliveries: totalDelayed,
    avgDelayDays: delayed > 0 ? Math.round((delaySum / delayed) * 10) / 10 : 0,
    completionRate:
      supplierPOs.length > 0 ? Math.round((deliveredPOs.length / supplierPOs.length) * 100) : 0,
    totalPurchaseValue: Math.round(totalPurchaseValue * 100) / 100,
    pendingPayments: Math.round(pendingPayments * 100) / 100,
    onTimeRate: evaluatedCount > 0 ? Math.round((onTime / evaluatedCount) * 100) : 0,
  };
}

export function isPOFullyAccounted(items: PurchaseOrderItem[]): boolean {
  if (items.length === 0) return false;
  return items.every((item) => item.receivedQty + item.damagedQty + (item.missingQty || 0) >= item.orderedQty);
}

export function isPOAllGoodReceived(items: PurchaseOrderItem[]): boolean {
  if (items.length === 0) return false;
  return items.every((item) => item.receivedQty >= item.orderedQty);
}

export function hasPermission(role: UserRole, action: string): boolean {
  const matrix: Record<UserRole, string[]> = {
    owner: [
      'manage_team',
      'manage_settings',
      'manage_suppliers',
      'manage_products',
      'manage_pos',
      'approve_pos',
      'receive_goods',
      'manage_invoices',
      'record_payments',
      'manage_documents',
      'delete_records',
    ],
    purchase_manager: [
      'manage_suppliers',
      'manage_products',
      'manage_pos',
      'approve_pos',
      'receive_goods',
      'manage_documents',
    ],
    accountant: ['manage_invoices', 'record_payments', 'manage_documents'],
    staff: ['receive_goods', 'manage_documents'],
  };
  return matrix[role]?.includes(action) ?? false;
}
