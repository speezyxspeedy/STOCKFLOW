export type UserRole = 'owner' | 'purchase_manager' | 'accountant' | 'staff';

export type MemberStatus = 'active' | 'invited' | 'disabled';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export type SupplierStatus = 'active' | 'archived';

export type ProductStatus = 'active' | 'inactive';

export type POStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'partially_received'
  | 'received'
  | 'closed'
  | 'cancelled';

export type InvoiceStatus = 'unpaid' | 'partially_paid' | 'paid' | 'overdue';

export type PaymentMethod =
  | 'bank_transfer'
  | 'check'
  | 'cash'
  | 'credit_card'
  | 'upi'
  | 'wire';

export type StockMovementType =
  | 'grn_in'
  | 'adjustment_in'
  | 'adjustment_out'
  | 'damaged_writeoff';

export type DocumentCategory =
  | 'quotation'
  | 'purchase_order'
  | 'invoice'
  | 'delivery_receipt'
  | 'other';

export type DocumentLinkedType =
  | 'supplier'
  | 'purchase_order'
  | 'grn'
  | 'invoice'
  | 'none';

export interface Business {
  id: string;
  name: string;
  industry?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  currency: CurrencyCode;
  ownerUid: string;
  poPrefix: string;
  defaultTaxRate: number;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  businessId?: string;
  role: UserRole;
  status: MemberStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface TeamMember {
  id: string;
  uid?: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: MemberStatus;
  businessId: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  companyName: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  gstin?: string;
  categories?: string[];
  paymentTerms: string;
  notes?: string;
  status: SupplierStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  businessId: string;
  name: string;
  sku: string;
  category?: string;
  unit: string;
  currentStock: number;
  minStockThreshold: number;
  reorderQty?: number;
  preferredSupplierId?: string;
  lastPurchasePrice: number;
  status: ProductStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface PurchaseOrder {
  id: string;
  businessId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  status: POStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  itemCount?: number;
  notes?: string;
  cancelReason?: string;
  createdByUid: string;
  assignedStaffUid?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PurchaseOrderItem {
  id: string;
  businessId: string;
  poId: string;
  productId?: string;
  productName: string;
  sku: string;
  unit: string;
  orderedQty: number;
  receivedQty: number;
  damagedQty: number;
  missingQty?: number;
  unitPrice: number;
  taxRate: number;
  discount: number;
  lineTotal: number;
}

export interface GoodsReceipt {
  id: string;
  businessId: string;
  grnNumber: string;
  poId: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string;
  receivedDate: string;
  verifiedBy: string;
  verifiedByUid: string;
  notes?: string;
  documentUrl?: string;
  totalReceivedQty?: number;
  totalDamagedQty?: number;
  totalMissingQty?: number;
  createdAt: string;
}

export interface GoodsReceiptItem {
  id: string;
  businessId: string;
  grnId: string;
  poId: string;
  poItemId: string;
  productId?: string;
  productName: string;
  sku?: string;
  orderedQty: number;
  receivedQty: number;
  damagedQty: number;
  missingQty: number;
}

export interface SupplierInvoice {
  id: string;
  businessId: string;
  invoiceNumber: string;
  poId: string;
  poNumber?: string;
  supplierId: string;
  supplierName?: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  amountPaid: number;
  balance: number;
  status: InvoiceStatus;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Payment {
  id: string;
  businessId: string;
  invoiceId: string;
  invoiceNumber?: string;
  supplierId: string;
  supplierName?: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  recordedByUid: string;
  recordedByName?: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  businessId: string;
  productId: string;
  productName?: string;
  sku?: string;
  type: StockMovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceType: 'grn' | 'manual';
  referenceId?: string;
  notes?: string;
  createdByUid: string;
  createdAt: string;
}

export interface DocumentRecord {
  id: string;
  businessId: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  sizeBytes: number;
  storagePath?: string;
  downloadUrl?: string;
  linkedType: DocumentLinkedType;
  linkedId?: string;
  linkedLabel?: string;
  uploadedByUid: string;
  uploadedByName?: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  businessId: string;
  entityType: string;
  entityId: string;
  entityLabel?: string;
  action: string;
  details?: string;
  actorUid: string;
  actorName?: string;
  createdAt: string;
}

export interface BusinessSettings {
  id: string;
  businessId: string;
  defaultPaymentTerms?: string;
  poPrefix: string;
  grnPrefix: string;
  defaultTaxRate: number;
  requireApprovalAbove?: number;
  currency: CurrencyCode;
  updatedAt?: string;
}

export interface WorkspaceDataset {
  business: Business;
  settings: BusinessSettings;
  members: TeamMember[];
  suppliers: Supplier[];
  products: Product[];
  purchaseOrders: PurchaseOrder[];
  purchaseOrderItems: PurchaseOrderItem[];
  goodsReceipts: GoodsReceipt[];
  goodsReceiptItems: GoodsReceiptItem[];
  invoices: SupplierInvoice[];
  payments: Payment[];
  stockMovements: StockMovement[];
  documents: DocumentRecord[];
  activityLogs: ActivityLog[];
}
