import { z } from 'zod';

export const businessSchema = z.object({
  name: z.string().trim().min(2, 'Business name must be at least 2 characters').max(120),
  industry: z.string().trim().max(80).optional(),
  email: z.string().trim().email('Enter a valid email').max(120).optional().or(z.literal('')),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  taxId: z.string().trim().max(40).optional(),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']),
  poPrefix: z.string().trim().min(1, 'PO prefix is required').max(12),
  defaultTaxRate: z.number().min(0, 'Tax cannot be negative').max(100, 'Tax cannot exceed 100%'),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(120),
  companyName: z.string().trim().min(1, 'Company name is required').max(140),
  contactPerson: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email('Invalid email address').max(120).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional(),
  gstin: z.string().trim().max(30).optional(),
  categories: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  paymentTerms: z.string().trim().min(1, 'Payment terms are required').max(60),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(['active', 'archived']).default('active'),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(140),
  sku: z.string().trim().min(1, 'SKU is required').max(40),
  category: z.string().trim().max(80).optional(),
  unit: z.string().trim().min(1, 'Unit is required').max(30),
  currentStock: z.number().min(0, 'Stock cannot be negative').max(10000000),
  minStockThreshold: z.number().min(0, 'Threshold cannot be negative').max(10000000),
  reorderQty: z.number().min(0).max(10000000).optional(),
  preferredSupplierId: z.string().max(128).optional(),
  lastPurchasePrice: z.number().min(0, 'Price cannot be negative').max(100000000),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const poLineItemSchema = z.object({
  productId: z.string().max(128).optional(),
  productName: z.string().trim().min(1, 'Product name is required').max(140),
  sku: z.string().trim().min(1, 'SKU is required').max(40),
  unit: z.string().trim().min(1, 'Unit is required').max(30),
  orderedQty: z.number().positive('Quantity must be greater than 0').max(10000000),
  unitPrice: z.number().min(0, 'Unit price cannot be negative').max(100000000),
  taxRate: z.number().min(0).max(100),
  discount: z.number().min(0).max(100000000),
});

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Select a supplier').max(128),
  orderDate: z.string().min(8, 'Order date is required').max(30),
  expectedDeliveryDate: z.string().min(8, 'Expected delivery date is required').max(30),
  notes: z.string().max(1500).optional(),
  items: z.array(poLineItemSchema).min(1, 'Add at least one line item'),
});

export const invoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1, 'Invoice number is required').max(50),
  poId: z.string().min(1, 'Select a purchase order').max(128),
  invoiceDate: z.string().min(8).max(30),
  dueDate: z.string().min(8).max(30),
  amount: z.number().positive('Invoice amount must be positive').max(1000000000),
  notes: z.string().max(1000).optional(),
});

export const paymentSchema = z.object({
  invoiceId: z.string().min(1, 'Select an invoice').max(128),
  amount: z.number().positive('Payment amount must be greater than 0').max(1000000000),
  paymentDate: z.string().min(8).max(30),
  method: z.enum(['bank_transfer', 'check', 'cash', 'credit_card', 'upi', 'wire']),
  reference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:';
  } catch {
    return false;
  }
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}
