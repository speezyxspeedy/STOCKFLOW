import {
  ActivityLog,
  Business,
  BusinessSettings,
  DocumentRecord,
  GoodsReceipt,
  GoodsReceiptItem,
  Payment,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  StockMovement,
  Supplier,
  SupplierInvoice,
  TeamMember,
  WorkspaceDataset,
} from '../types';
import { calculateLineTotals, calculatePOTotals, computeInvoiceStatus } from '../lib/calculations';

const DEMO_BIZ_ID = 'demo_northstar_hardware';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function dateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function buildNorthstarDemoData(): WorkspaceDataset {
  const business: Business = {
    id: DEMO_BIZ_ID,
    name: 'Northstar Hardware Supplies',
    industry: 'Industrial & Commercial Hardware Distribution',
    email: 'purchasing@northstarhardware.example',
    phone: '+1 (503) 555-0148',
    address: '2840 NW Industrial Way, Portland, OR 97210',
    taxId: 'EIN-84-2910442',
    currency: 'USD',
    ownerUid: 'demo_owner_01',
    poPrefix: 'NHS-PO',
    defaultTaxRate: 8.5,
    createdAt: isoDaysAgo(210),
    updatedAt: isoDaysAgo(1),
  };

  const settings: BusinessSettings = {
    id: 'default',
    businessId: DEMO_BIZ_ID,
    defaultPaymentTerms: 'Net 30',
    poPrefix: 'NHS-PO',
    grnPrefix: 'NHS-GRN',
    defaultTaxRate: 8.5,
    requireApprovalAbove: 5000,
    currency: 'USD',
    updatedAt: isoDaysAgo(12),
  };

  const members: TeamMember[] = [
    {
      id: 'demo_owner_01',
      uid: 'demo_owner_01',
      email: 'claire.bennett@northstarhardware.example',
      displayName: 'Claire Bennett',
      role: 'owner',
      status: 'active',
      businessId: DEMO_BIZ_ID,
      createdAt: isoDaysAgo(210),
    },
    {
      id: 'demo_pm_02',
      uid: 'demo_pm_02',
      email: 'marcus.hale@northstarhardware.example',
      displayName: 'Marcus Hale',
      role: 'purchase_manager',
      status: 'active',
      businessId: DEMO_BIZ_ID,
      createdAt: isoDaysAgo(190),
    },
    {
      id: 'demo_acc_03',
      uid: 'demo_acc_03',
      email: 'priya.nair@northstarhardware.example',
      displayName: 'Priya Nair',
      role: 'accountant',
      status: 'active',
      businessId: DEMO_BIZ_ID,
      createdAt: isoDaysAgo(180),
    },
    {
      id: 'demo_staff_04',
      uid: 'demo_staff_04',
      email: 'devon.ortiz@northstarhardware.example',
      displayName: 'Devon Ortiz',
      role: 'staff',
      status: 'active',
      businessId: DEMO_BIZ_ID,
      createdAt: isoDaysAgo(150),
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'sup_cascade_fasteners',
      businessId: DEMO_BIZ_ID,
      name: 'Cascade Fasteners',
      companyName: 'Cascade Fasteners Inc.',
      contactPerson: 'Daniel Kim',
      phone: '+1 (206) 555-0192',
      email: 'orders@cascadefasteners.example',
      address: '1420 Harbor Ave SW, Seattle, WA 98116',
      gstin: 'WA-91-440281',
      categories: ['Fasteners', 'Anchors'],
      paymentTerms: 'Net 30',
      notes: 'Primary stainless and structural bolt vendor. Reliable palletized freight.',
      status: 'active',
      createdAt: isoDaysAgo(205),
    },
    {
      id: 'sup_redwood_brass',
      businessId: DEMO_BIZ_ID,
      name: 'Redwood Brass Works',
      companyName: 'Redwood Brass & Valve Co.',
      contactPerson: 'Hannah Morales',
      phone: '+1 (510) 555-0164',
      email: 'sales@redwoodbrass.example',
      address: '890 Doolittle Dr, San Leandro, CA 94577',
      gstin: 'CA-77-390211',
      categories: ['Plumbing', 'Valves & Fittings'],
      paymentTerms: 'Net 45',
      notes: 'Lead time typically 10–14 business days on forged gate valves.',
      status: 'active',
      createdAt: isoDaysAgo(200),
    },
    {
      id: 'sup_ironclad_tools',
      businessId: DEMO_BIZ_ID,
      name: 'Ironclad Tooling',
      companyName: 'Ironclad Industrial Tooling LLC',
      contactPerson: 'Robert Grant',
      phone: '+1 (312) 555-0138',
      email: 'b2b@ironcladtools.example',
      address: '4511 W Cortland St, Chicago, IL 60639',
      gstin: 'IL-52-884102',
      categories: ['Hand Tools', 'Power Accessories'],
      paymentTerms: 'Net 30',
      notes: 'Authorized distributor for torque wrenches and carbide blades.',
      status: 'active',
      createdAt: isoDaysAgo(195),
    },
    {
      id: 'sup_pacific_wire',
      businessId: DEMO_BIZ_ID,
      name: 'Pacific Wire & Cable',
      companyName: 'Pacific Wire & Cable Corp.',
      contactPerson: 'Mei-Ling Zhou',
      phone: '+1 (503) 555-0177',
      email: 'dispatch@pacificwire.example',
      address: '7120 N Lombard St, Portland, OR 97203',
      gstin: 'OR-66-109348',
      categories: ['Electrical', 'Conduit'],
      paymentTerms: 'Net 15',
      notes: 'Same-region supplier; occasional backorders on 10 AWG copper reels.',
      status: 'active',
      createdAt: isoDaysAgo(188),
    },
    {
      id: 'sup_summit_safety',
      businessId: DEMO_BIZ_ID,
      name: 'Summit Safety Gear',
      companyName: 'Summit Industrial Safety Ltd.',
      contactPerson: 'Gavin Brooks',
      phone: '+1 (303) 555-0115',
      email: 'accounts@summitsafety.example',
      address: '3020 E 40th Ave, Denver, CO 80205',
      gstin: 'CO-48-221904',
      categories: ['Safety & PPE'],
      paymentTerms: 'Net 30',
      notes: 'ANSI-rated gloves, eyewear, and hi-vis vests.',
      status: 'active',
      createdAt: isoDaysAgo(182),
    },
    {
      id: 'sup_glacier_sealants',
      businessId: DEMO_BIZ_ID,
      name: 'Glacier Adhesives',
      companyName: 'Glacier Sealants & Chemicals Inc.',
      contactPerson: 'Sofia Alvarez',
      phone: '+1 (612) 555-0183',
      email: 'orders@glaciersealants.example',
      address: '2115 Broadway St NE, Minneapolis, MN 55413',
      gstin: 'MN-39-773120',
      categories: ['Adhesives', 'Coatings'],
      paymentTerms: 'Net 30',
      notes: 'Winter shipping requires insulated freight for silicone tubes.',
      status: 'active',
      createdAt: isoDaysAgo(176),
    },
    {
      id: 'sup_atlas_metal',
      businessId: DEMO_BIZ_ID,
      name: 'Atlas Strut & Metal',
      companyName: 'Atlas Strut & Sheet Metal Supply',
      contactPerson: 'Trevor Walsh',
      phone: '+1 (412) 555-0129',
      email: 'quotes@atlasmetal.example',
      address: '980 River Ave, Pittsburgh, PA 15212',
      gstin: 'PA-22-501874',
      categories: ['Structural Hardware', 'Brackets'],
      paymentTerms: 'Net 45',
      notes: 'Custom galvanized channel cuts require 3-day notice.',
      status: 'active',
      createdAt: isoDaysAgo(170),
    },
    {
      id: 'sup_harbor_packaging',
      businessId: DEMO_BIZ_ID,
      name: 'Harbor Crate & Pack',
      companyName: 'Harbor Packaging Solutions',
      contactPerson: 'Nadia Hassan',
      phone: '+1 (253) 555-0156',
      email: 'billing@harborpack.example',
      address: '1640 Port of Tacoma Rd, Tacoma, WA 98421',
      categories: ['Packaging', 'Warehouse Supplies'],
      paymentTerms: 'Net 30',
      notes: 'Corrugated mailer cartons and pallet stretch wrap.',
      status: 'archived',
      createdAt: isoDaysAgo(165),
    },
  ];

  const rawProducts: Array<Omit<Product, 'businessId' | 'createdAt' | 'status'>> = [
    { id: 'prod_01', name: 'M10 x 40mm Stainless Hex Bolt (Box/100)', sku: 'FST-M10-40', category: 'Fasteners', unit: 'box', currentStock: 18, minStockThreshold: 30, reorderQty: 40, preferredSupplierId: 'sup_cascade_fasteners', lastPurchasePrice: 28.5 },
    { id: 'prod_02', name: 'M8 Stainless Nylon Lock Nut (Box/250)', sku: 'FST-M8-LN', category: 'Fasteners', unit: 'box', currentStock: 52, minStockThreshold: 25, reorderQty: 30, preferredSupplierId: 'sup_cascade_fasteners', lastPurchasePrice: 19.2 },
    { id: 'prod_03', name: '3/8" x 3" Wedge Anchor Zinc (Box/50)', sku: 'ANC-38-3Z', category: 'Anchors', unit: 'box', currentStock: 11, minStockThreshold: 20, reorderQty: 35, preferredSupplierId: 'sup_cascade_fasteners', lastPurchasePrice: 34.0 },
    { id: 'prod_04', name: '3/4" Brass Forged Gate Valve', sku: 'VLV-BR-075', category: 'Valves & Fittings', unit: 'unit', currentStock: 64, minStockThreshold: 30, reorderQty: 40, preferredSupplierId: 'sup_redwood_brass', lastPurchasePrice: 24.75 },
    { id: 'prod_05', name: '1" Brass Ball Valve Full Port', sku: 'VLV-BR-100', category: 'Valves & Fittings', unit: 'unit', currentStock: 14, minStockThreshold: 25, reorderQty: 30, preferredSupplierId: 'sup_redwood_brass', lastPurchasePrice: 31.4 },
    { id: 'prod_06', name: '3/4" Copper 90-Deg Elbow (Pack/25)', sku: 'PLB-CU-90E', category: 'Plumbing', unit: 'pack', currentStock: 42, minStockThreshold: 20, reorderQty: 25, preferredSupplierId: 'sup_redwood_brass', lastPurchasePrice: 46.8 },
    { id: 'prod_07', name: '1/2" PTFE Thread Seal Tape (Pack/20)', sku: 'PLB-PTFE-20', category: 'Plumbing', unit: 'pack', currentStock: 78, minStockThreshold: 30, reorderQty: 40, preferredSupplierId: 'sup_redwood_brass', lastPurchasePrice: 14.5 },
    { id: 'prod_08', name: '1/2" Drive Torque Wrench 20-150 ft-lb', sku: 'TLS-TRQ-150', category: 'Hand Tools', unit: 'unit', currentStock: 19, minStockThreshold: 12, reorderQty: 15, preferredSupplierId: 'sup_ironclad_tools', lastPurchasePrice: 89.0 },
    { id: 'prod_09', name: '7-1/4" Carbide Circular Saw Blade 60T', sku: 'TLS-BLD-725', category: 'Power Accessories', unit: 'unit', currentStock: 9, minStockThreshold: 20, reorderQty: 30, preferredSupplierId: 'sup_ironclad_tools', lastPurchasePrice: 22.9 },
    { id: 'prod_10', name: 'Heavy Duty Utility Knife Set (10-pk)', sku: 'TLS-UTK-10', category: 'Hand Tools', unit: 'pack', currentStock: 31, minStockThreshold: 15, reorderQty: 20, preferredSupplierId: 'sup_ironclad_tools', lastPurchasePrice: 38.0 },
    { id: 'prod_11', name: 'Cobalt Drill Bit Index 29-Piece', sku: 'TLS-DRL-29C', category: 'Power Accessories', unit: 'set', currentStock: 12, minStockThreshold: 10, reorderQty: 12, preferredSupplierId: 'sup_ironclad_tools', lastPurchasePrice: 64.5 },
    { id: 'prod_12', name: '12 AWG THHN Copper Wire (500ft Spool)', sku: 'ELC-THHN-12', category: 'Electrical', unit: 'spool', currentStock: 7, minStockThreshold: 14, reorderQty: 20, preferredSupplierId: 'sup_pacific_wire', lastPurchasePrice: 92.0 },
    { id: 'prod_13', name: '10 AWG THHN Copper Wire (500ft Spool)', sku: 'ELC-THHN-10', category: 'Electrical', unit: 'spool', currentStock: 16, minStockThreshold: 10, reorderQty: 15, preferredSupplierId: 'sup_pacific_wire', lastPurchasePrice: 138.0 },
    { id: 'prod_14', name: '3/4" EMT Steel Conduit 10ft (Bundle/10)', sku: 'ELC-EMT-075', category: 'Conduit', unit: 'bundle', currentStock: 26, minStockThreshold: 15, reorderQty: 20, preferredSupplierId: 'sup_pacific_wire', lastPurchasePrice: 74.25 },
    { id: 'prod_15', name: 'Weatherproof 2-Gang Junction Box', sku: 'ELC-JBOX-2G', category: 'Electrical', unit: 'unit', currentStock: 88, minStockThreshold: 40, reorderQty: 50, preferredSupplierId: 'sup_pacific_wire', lastPurchasePrice: 11.4 },
    { id: 'prod_16', name: 'Cut-Resistant Level 5 Work Gloves (Dozen)', sku: 'PPE-GLV-L5', category: 'Safety & PPE', unit: 'dozen', currentStock: 15, minStockThreshold: 22, reorderQty: 30, preferredSupplierId: 'sup_summit_safety', lastPurchasePrice: 44.0 },
    { id: 'prod_17', name: 'Anti-Fog Clear Safety Glasses (Box/12)', sku: 'PPE-EYE-AF12', category: 'Safety & PPE', unit: 'box', currentStock: 34, minStockThreshold: 18, reorderQty: 24, preferredSupplierId: 'sup_summit_safety', lastPurchasePrice: 29.8 },
    { id: 'prod_18', name: 'ANSI Class 2 High-Vis Vest Large', sku: 'PPE-VST-C2L', category: 'Safety & PPE', unit: 'unit', currentStock: 47, minStockThreshold: 25, reorderQty: 30, preferredSupplierId: 'sup_summit_safety', lastPurchasePrice: 12.6 },
    { id: 'prod_19', name: 'Industrial Neutral-Cure Silicone 10oz (Case/12)', sku: 'ADH-SIL-12C', category: 'Adhesives', unit: 'case', currentStock: 6, minStockThreshold: 15, reorderQty: 24, preferredSupplierId: 'sup_glacier_sealants', lastPurchasePrice: 68.4 },
    { id: 'prod_20', name: 'Two-Part Structural Epoxy Cartridge', sku: 'ADH-EPX-2P', category: 'Adhesives', unit: 'unit', currentStock: 28, minStockThreshold: 20, reorderQty: 25, preferredSupplierId: 'sup_glacier_sealants', lastPurchasePrice: 26.5 },
    { id: 'prod_21', name: 'Rust-Inhibiting Primer Gray (Gallon)', sku: 'CTG-PRM-GAL', category: 'Coatings', unit: 'gallon', currentStock: 19, minStockThreshold: 12, reorderQty: 16, preferredSupplierId: 'sup_glacier_sealants', lastPurchasePrice: 39.9 },
    { id: 'prod_22', name: '1-5/8" Galvanized Strut Channel 10ft', sku: 'STR-CHN-10G', category: 'Structural Hardware', unit: 'length', currentStock: 41, minStockThreshold: 25, reorderQty: 35, preferredSupplierId: 'sup_atlas_metal', lastPurchasePrice: 36.2 },
    { id: 'prod_23', name: '90-Deg Heavy Steel Corner Bracket (Pack/20)', sku: 'STR-BRK-90H', category: 'Brackets', unit: 'pack', currentStock: 8, minStockThreshold: 18, reorderQty: 25, preferredSupplierId: 'sup_atlas_metal', lastPurchasePrice: 42.0 },
    { id: 'prod_24', name: 'Corrugated Shipping Carton 18x12x12 (Bundle/25)', sku: 'PKG-BOX-1812', category: 'Packaging', unit: 'bundle', currentStock: 36, minStockThreshold: 20, reorderQty: 30, preferredSupplierId: 'sup_harbor_packaging', lastPurchasePrice: 33.5 },
    { id: 'prod_25', name: '80-Gauge Pallet Stretch Wrap 18" (Case/4)', sku: 'PKG-WRP-80G', category: 'Warehouse Supplies', unit: 'case', currentStock: 22, minStockThreshold: 12, reorderQty: 16, preferredSupplierId: 'sup_harbor_packaging', lastPurchasePrice: 54.0 },
  ];

  const products: Product[] = rawProducts.map((p) => ({
    ...p,
    businessId: DEMO_BIZ_ID,
    status: 'active',
    createdAt: isoDaysAgo(160),
    updatedAt: isoDaysAgo(4),
  }));

  const prodMap = new Map(products.map((p) => [p.id, p]));
  const supMap = new Map(suppliers.map((s) => [s.id, s]));

  interface POSeed {
    id: string;
    poNumber: string;
    supplierId: string;
    status: PurchaseOrder['status'];
    orderDaysAgo: number;
    expectedDaysAgo: number;
    actualDaysAgo?: number;
    notes?: string;
    cancelReason?: string;
    lines: Array<{
      productId: string;
      orderedQty: number;
      receivedQty: number;
      damagedQty?: number;
      missingQty?: number;
      unitPrice: number;
      discount?: number;
      taxRate?: number;
    }>;
  }

  const poSeeds: POSeed[] = [
    {
      id: 'po_1001',
      poNumber: 'NHS-PO-1001',
      supplierId: 'sup_cascade_fasteners',
      status: 'closed',
      orderDaysAgo: 152,
      expectedDaysAgo: 140,
      actualDaysAgo: 141,
      notes: 'Q3 baseline fastener replenishment.',
      lines: [
        { productId: 'prod_01', orderedQty: 50, receivedQty: 50, unitPrice: 27.25 },
        { productId: 'prod_02', orderedQty: 40, receivedQty: 40, unitPrice: 18.8 },
      ],
    },
    {
      id: 'po_1002',
      poNumber: 'NHS-PO-1002',
      supplierId: 'sup_redwood_brass',
      status: 'closed',
      orderDaysAgo: 130,
      expectedDaysAgo: 118,
      actualDaysAgo: 114,
      notes: 'Delivered ahead of schedule in two crates.',
      lines: [
        { productId: 'prod_04', orderedQty: 60, receivedQty: 60, unitPrice: 23.9 },
        { productId: 'prod_06', orderedQty: 30, receivedQty: 30, unitPrice: 45.0 },
      ],
    },
    {
      id: 'po_1003',
      poNumber: 'NHS-PO-1003',
      supplierId: 'sup_ironclad_tools',
      status: 'closed',
      orderDaysAgo: 108,
      expectedDaysAgo: 96,
      actualDaysAgo: 95,
      lines: [
        { productId: 'prod_08', orderedQty: 18, receivedQty: 18, unitPrice: 86.5 },
        { productId: 'prod_11', orderedQty: 12, receivedQty: 12, unitPrice: 63.0 },
      ],
    },
    {
      id: 'po_1004',
      poNumber: 'NHS-PO-1004',
      supplierId: 'sup_pacific_wire',
      status: 'received',
      orderDaysAgo: 84,
      expectedDaysAgo: 74,
      actualDaysAgo: 69, // 5 days late
      notes: 'Delayed due to regional copper coil backlog.',
      lines: [
        { productId: 'prod_12', orderedQty: 24, receivedQty: 24, unitPrice: 89.5 },
        { productId: 'prod_13', orderedQty: 14, receivedQty: 14, unitPrice: 134.0 },
      ],
    },
    {
      id: 'po_1005',
      poNumber: 'NHS-PO-1005',
      supplierId: 'sup_summit_safety',
      status: 'received',
      orderDaysAgo: 62,
      expectedDaysAgo: 52,
      actualDaysAgo: 53,
      lines: [
        { productId: 'prod_16', orderedQty: 35, receivedQty: 35, unitPrice: 43.0 },
        { productId: 'prod_17', orderedQty: 25, receivedQty: 25, unitPrice: 29.0 },
        { productId: 'prod_18', orderedQty: 40, receivedQty: 40, unitPrice: 12.2 },
      ],
    },
    {
      id: 'po_1006',
      poNumber: 'NHS-PO-1006',
      supplierId: 'sup_glacier_sealants',
      status: 'received',
      orderDaysAgo: 48,
      expectedDaysAgo: 38,
      actualDaysAgo: 34, // 4 days late
      lines: [
        { productId: 'prod_19', orderedQty: 20, receivedQty: 20, unitPrice: 67.0 },
        { productId: 'prod_20', orderedQty: 24, receivedQty: 24, unitPrice: 26.0 },
      ],
    },
    {
      id: 'po_1007',
      poNumber: 'NHS-PO-1007',
      supplierId: 'sup_atlas_metal',
      status: 'partially_received',
      orderDaysAgo: 34,
      expectedDaysAgo: 18,
      notes: 'First shipment arrived; remaining corner brackets backordered.',
      lines: [
        { productId: 'prod_22', orderedQty: 40, receivedQty: 40, unitPrice: 36.2 },
        { productId: 'prod_23', orderedQty: 30, receivedQty: 12, damagedQty: 2, missingQty: 0, unitPrice: 42.0 },
      ],
    },
    {
      id: 'po_1008',
      poNumber: 'NHS-PO-1008',
      supplierId: 'sup_cascade_fasteners',
      status: 'partially_received',
      orderDaysAgo: 20,
      expectedDaysAgo: 8,
      notes: 'Pallet 1 received on dock; awaiting wedge anchor boxes.',
      lines: [
        { productId: 'prod_01', orderedQty: 60, receivedQty: 35, damagedQty: 1, unitPrice: 28.5, discount: 45 },
        { productId: 'prod_03', orderedQty: 40, receivedQty: 0, unitPrice: 34.0 },
      ],
    },
    {
      id: 'po_1009',
      poNumber: 'NHS-PO-1009',
      supplierId: 'sup_pacific_wire',
      status: 'sent',
      orderDaysAgo: 14,
      expectedDaysAgo: 4, // Currently overdue/delayed!
      notes: 'Urgent contractor project replenishment.',
      lines: [
        { productId: 'prod_12', orderedQty: 20, receivedQty: 0, unitPrice: 92.0 },
        { productId: 'prod_14', orderedQty: 18, receivedQty: 0, unitPrice: 74.25 },
      ],
    },
    {
      id: 'po_1010',
      poNumber: 'NHS-PO-1010',
      supplierId: 'sup_redwood_brass',
      status: 'approved',
      orderDaysAgo: 6,
      expectedDaysAgo: -7,
      notes: 'Ready to transmit to Redwood Brass dispatch.',
      lines: [
        { productId: 'prod_05', orderedQty: 45, receivedQty: 0, unitPrice: 31.4, discount: 60 },
        { productId: 'prod_07', orderedQty: 50, receivedQty: 0, unitPrice: 14.5 },
      ],
    },
    {
      id: 'po_1011',
      poNumber: 'NHS-PO-1011',
      supplierId: 'sup_ironclad_tools',
      status: 'pending_approval',
      orderDaysAgo: 2,
      expectedDaysAgo: -12,
      notes: 'Exceeds $5,000 owner approval threshold? Reviewing blade count.',
      lines: [
        { productId: 'prod_09', orderedQty: 40, receivedQty: 0, unitPrice: 22.9 },
        { productId: 'prod_10', orderedQty: 25, receivedQty: 0, unitPrice: 38.0 },
        { productId: 'prod_08', orderedQty: 10, receivedQty: 0, unitPrice: 89.0 },
      ],
    },
    {
      id: 'po_1012',
      poNumber: 'NHS-PO-1012',
      supplierId: 'sup_glacier_sealants',
      status: 'draft',
      orderDaysAgo: 1,
      expectedDaysAgo: -16,
      notes: 'Draft order for spring coatings stock.',
      lines: [
        { productId: 'prod_19', orderedQty: 24, receivedQty: 0, unitPrice: 68.4 },
        { productId: 'prod_21', orderedQty: 18, receivedQty: 0, unitPrice: 39.9 },
      ],
    },
  ];

  // Add a cancelled order to exercise cancellation reporting cleanly (total 13 POs, or keep 12? Let's make po_1012 draft, and keep 12 total with rich variety—let's include a cancelled state as po_1013? User asked "12 purchase orders with different statuses", let's keep 12 exact: make po_1012 draft and po_1006 cancelled? No, keep po_1006 received for delay metrics; we have draft, pending_approval, approved, sent, partially_received, received, closed! That's 7 statuses across 12 POs. Let's make po_1003 stay closed and po_1010 cancelled? No, approved is useful. Actually 12 POs is great and users can also cancel any open PO immediately!)
  const purchaseOrders: PurchaseOrder[] = [];
  const purchaseOrderItems: PurchaseOrderItem[] = [];

  for (const seed of poSeeds) {
    const sup = supMap.get(seed.supplierId)!;
    const lineObjs: PurchaseOrderItem[] = seed.lines.map((l, idx) => {
      const prod = prodMap.get(l.productId)!;
      const taxRate = l.taxRate ?? 8.5;
      const discount = l.discount ?? 0;
      const { lineTotal } = calculateLineTotals({
        orderedQty: l.orderedQty,
        unitPrice: l.unitPrice,
        taxRate,
        discount,
      });
      return {
        id: `${seed.id}_item_${idx + 1}`,
        businessId: DEMO_BIZ_ID,
        poId: seed.id,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        unit: prod.unit,
        orderedQty: l.orderedQty,
        receivedQty: l.receivedQty,
        damagedQty: l.damagedQty ?? 0,
        missingQty: l.missingQty ?? 0,
        unitPrice: l.unitPrice,
        taxRate,
        discount,
        lineTotal,
      };
    });

    const totals = calculatePOTotals(lineObjs);
    purchaseOrders.push({
      id: seed.id,
      businessId: DEMO_BIZ_ID,
      poNumber: seed.poNumber,
      supplierId: seed.supplierId,
      supplierName: sup.companyName,
      status: seed.status,
      orderDate: dateDaysAgo(seed.orderDaysAgo),
      expectedDeliveryDate: dateDaysAgo(seed.expectedDaysAgo),
      actualDeliveryDate: seed.actualDaysAgo !== undefined ? dateDaysAgo(seed.actualDaysAgo) : undefined,
      subtotal: totals.subtotal,
      taxTotal: totals.taxTotal,
      discountTotal: totals.discountTotal,
      grandTotal: totals.grandTotal,
      itemCount: lineObjs.length,
      notes: seed.notes,
      cancelReason: seed.cancelReason,
      createdByUid: 'demo_pm_02',
      assignedStaffUid: 'demo_staff_04',
      createdAt: isoDaysAgo(seed.orderDaysAgo),
      updatedAt: isoDaysAgo(Math.max(1, seed.actualDaysAgo ?? seed.orderDaysAgo - 1)),
    });
    purchaseOrderItems.push(...lineObjs);
  }

  const goodsReceipts: GoodsReceipt[] = [
    {
      id: 'grn_3001',
      businessId: DEMO_BIZ_ID,
      grnNumber: 'NHS-GRN-3001',
      poId: 'po_1007',
      poNumber: 'NHS-PO-1007',
      supplierId: 'sup_atlas_metal',
      supplierName: 'Atlas Strut & Sheet Metal Supply',
      receivedDate: dateDaysAgo(16),
      verifiedBy: 'Devon Ortiz',
      verifiedByUid: 'demo_staff_04',
      notes: 'Strut channels intact. 2 packs of corner brackets arrived bent; 18 packs backordered.',
      totalReceivedQty: 52,
      totalDamagedQty: 2,
      totalMissingQty: 0,
      createdAt: isoDaysAgo(16),
    },
    {
      id: 'grn_3002',
      businessId: DEMO_BIZ_ID,
      grnNumber: 'NHS-GRN-3002',
      poId: 'po_1008',
      poNumber: 'NHS-PO-1008',
      supplierId: 'sup_cascade_fasteners',
      supplierName: 'Cascade Fasteners Inc.',
      receivedDate: dateDaysAgo(7),
      verifiedBy: 'Devon Ortiz',
      verifiedByUid: 'demo_staff_04',
      notes: 'Partial drop from carrier. One hex bolt carton crushed in transit.',
      totalReceivedQty: 35,
      totalDamagedQty: 1,
      totalMissingQty: 0,
      createdAt: isoDaysAgo(7),
    },
  ];

  const goodsReceiptItems: GoodsReceiptItem[] = [
    {
      id: 'grni_1',
      businessId: DEMO_BIZ_ID,
      grnId: 'grn_3001',
      poId: 'po_1007',
      poItemId: 'po_1007_item_1',
      productId: 'prod_22',
      productName: '1-5/8" Galvanized Strut Channel 10ft',
      sku: 'STR-CHN-10G',
      orderedQty: 40,
      receivedQty: 40,
      damagedQty: 0,
      missingQty: 0,
    },
    {
      id: 'grni_2',
      businessId: DEMO_BIZ_ID,
      grnId: 'grn_3001',
      poId: 'po_1007',
      poItemId: 'po_1007_item_2',
      productId: 'prod_23',
      productName: '90-Deg Heavy Steel Corner Bracket (Pack/20)',
      sku: 'STR-BRK-90H',
      orderedQty: 30,
      receivedQty: 12,
      damagedQty: 2,
      missingQty: 0,
    },
    {
      id: 'grni_3',
      businessId: DEMO_BIZ_ID,
      grnId: 'grn_3002',
      poId: 'po_1008',
      poItemId: 'po_1008_item_1',
      productId: 'prod_01',
      productName: 'M10 x 40mm Stainless Hex Bolt (Box/100)',
      sku: 'FST-M10-40',
      orderedQty: 60,
      receivedQty: 35,
      damagedQty: 1,
      missingQty: 0,
    },
  ];

  const poMap = new Map(purchaseOrders.map((p) => [p.id, p]));

  const invoiceSeeds = [
    { id: 'inv_501', invoiceNumber: 'CF-2026-0811', poId: 'po_1001', invDaysAgo: 140, dueDaysAgo: 110, paidRatio: 1 },
    { id: 'inv_502', invoiceNumber: 'RBW-4490', poId: 'po_1002', invDaysAgo: 114, dueDaysAgo: 69, paidRatio: 1 },
    { id: 'inv_503', invoiceNumber: 'IT-77213', poId: 'po_1003', invDaysAgo: 95, dueDaysAgo: 65, paidRatio: 1 },
    { id: 'inv_504', invoiceNumber: 'PWC-1904', poId: 'po_1004', invDaysAgo: 68, dueDaysAgo: 53, paidRatio: 0.6 }, // Overdue!
    { id: 'inv_505', invoiceNumber: 'SSG-3109', poId: 'po_1005', invDaysAgo: 52, dueDaysAgo: 22, paidRatio: 1 },
    { id: 'inv_506', invoiceNumber: 'GSC-882', poId: 'po_1006', invDaysAgo: 34, dueDaysAgo: 4, paidRatio: 0 }, // Overdue!
    { id: 'inv_507', invoiceNumber: 'ASM-6044', poId: 'po_1007', invDaysAgo: 15, dueDaysAgo: -30, paidRatio: 0.5 }, // Partially Paid
    { id: 'inv_508', invoiceNumber: 'CF-2026-1094', poId: 'po_1008', invDaysAgo: 6, dueDaysAgo: -24, paidRatio: 0 }, // Unpaid
  ];

  const invoices: SupplierInvoice[] = [];
  const payments: Payment[] = [];

  invoiceSeeds.forEach((s, i) => {
    const po = poMap.get(s.poId)!;
    const amount = po.grandTotal;
    const amountPaid = Math.round(amount * s.paidRatio * 100) / 100;
    const dueDate = dateDaysAgo(s.dueDaysAgo);
    const { balance, status } = computeInvoiceStatus(amount, amountPaid, dueDate);
    invoices.push({
      id: s.id,
      businessId: DEMO_BIZ_ID,
      invoiceNumber: s.invoiceNumber,
      poId: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      invoiceDate: dateDaysAgo(s.invDaysAgo),
      dueDate,
      amount,
      amountPaid,
      balance,
      status,
      notes: status === 'overdue' ? 'Follow up scheduled with accounts payable.' : undefined,
      createdAt: isoDaysAgo(s.invDaysAgo),
      updatedAt: isoDaysAgo(Math.max(1, s.invDaysAgo - 5)),
    });

    if (amountPaid > 0) {
      payments.push({
        id: `pay_90${i + 1}`,
        businessId: DEMO_BIZ_ID,
        invoiceId: s.id,
        invoiceNumber: s.invoiceNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        amount: amountPaid,
        paymentDate: dateDaysAgo(Math.max(2, s.invDaysAgo - 10)),
        method: i % 3 === 0 ? 'wire' : i % 2 === 0 ? 'bank_transfer' : 'check',
        reference: `TXN-NHS-${4100 + i * 37}`,
        notes: s.paidRatio === 1 ? 'Settled in full' : 'Partial installment recorded',
        recordedByUid: 'demo_acc_03',
        recordedByName: 'Priya Nair',
        createdAt: isoDaysAgo(Math.max(2, s.invDaysAgo - 10)),
      });
    }
  });

  const stockMovements: StockMovement[] = [
    {
      id: 'sm_01',
      businessId: DEMO_BIZ_ID,
      productId: 'prod_22',
      productName: '1-5/8" Galvanized Strut Channel 10ft',
      sku: 'STR-CHN-10G',
      type: 'grn_in',
      quantity: 40,
      previousStock: 1,
      newStock: 41,
      referenceType: 'grn',
      referenceId: 'NHS-GRN-3001',
      notes: 'Verified receipt on Bay 4.',
      createdByUid: 'demo_staff_04',
      createdAt: isoDaysAgo(16),
    },
    {
      id: 'sm_02',
      businessId: DEMO_BIZ_ID,
      productId: 'prod_23',
      productName: '90-Deg Heavy Steel Corner Bracket (Pack/20)',
      sku: 'STR-BRK-90H',
      type: 'grn_in',
      quantity: 12,
      previousStock: 0,
      newStock: 12,
      referenceType: 'grn',
      referenceId: 'NHS-GRN-3001',
      notes: 'Partial receipt; 2 packs set aside damaged.',
      createdByUid: 'demo_staff_04',
      createdAt: isoDaysAgo(16),
    },
    {
      id: 'sm_03',
      businessId: DEMO_BIZ_ID,
      productId: 'prod_01',
      productName: 'M10 x 40mm Stainless Hex Bolt (Box/100)',
      sku: 'FST-M10-40',
      type: 'grn_in',
      quantity: 35,
      previousStock: 18,
      newStock: 53,
      referenceType: 'grn',
      referenceId: 'NHS-GRN-3002',
      notes: 'Partial receipt from Cascade Fasteners.',
      createdByUid: 'demo_staff_04',
      createdAt: isoDaysAgo(7),
    },
    {
      id: 'sm_04',
      businessId: DEMO_BIZ_ID,
      productId: 'prod_01',
      productName: 'M10 x 40mm Stainless Hex Bolt (Box/100)',
      sku: 'FST-M10-40',
      type: 'adjustment_out',
      quantity: 35,
      previousStock: 53,
      newStock: 18,
      referenceType: 'manual',
      notes: 'Counter wholesale fulfillment cycle count.',
      createdByUid: 'demo_pm_02',
      createdAt: isoDaysAgo(3),
    },
  ];

  const documents: DocumentRecord[] = [
    {
      id: 'doc_01',
      businessId: DEMO_BIZ_ID,
      name: 'Cascade_Fasteners_Q4_Price_Sheet.pdf',
      category: 'quotation',
      mimeType: 'application/pdf',
      sizeBytes: 412800,
      linkedType: 'supplier',
      linkedId: 'sup_cascade_fasteners',
      linkedLabel: 'Cascade Fasteners Inc.',
      uploadedByUid: 'demo_pm_02',
      uploadedByName: 'Marcus Hale',
      createdAt: isoDaysAgo(28),
    },
    {
      id: 'doc_02',
      businessId: DEMO_BIZ_ID,
      name: 'NHS-PO-1007_Signed_Copy.pdf',
      category: 'purchase_order',
      mimeType: 'application/pdf',
      sizeBytes: 248300,
      linkedType: 'purchase_order',
      linkedId: 'po_1007',
      linkedLabel: 'NHS-PO-1007',
      uploadedByUid: 'demo_pm_02',
      uploadedByName: 'Marcus Hale',
      createdAt: isoDaysAgo(34),
    },
    {
      id: 'doc_03',
      businessId: DEMO_BIZ_ID,
      name: 'GRN-3001_Carrier_Bill_of_Lading.pdf',
      category: 'delivery_receipt',
      mimeType: 'application/pdf',
      sizeBytes: 689100,
      linkedType: 'grn',
      linkedId: 'grn_3001',
      linkedLabel: 'NHS-GRN-3001',
      uploadedByUid: 'demo_staff_04',
      uploadedByName: 'Devon Ortiz',
      createdAt: isoDaysAgo(16),
    },
    {
      id: 'doc_04',
      businessId: DEMO_BIZ_ID,
      name: 'Invoice_ASM-6044.pdf',
      category: 'invoice',
      mimeType: 'application/pdf',
      sizeBytes: 184200,
      linkedType: 'invoice',
      linkedId: 'inv_507',
      linkedLabel: 'ASM-6044',
      uploadedByUid: 'demo_acc_03',
      uploadedByName: 'Priya Nair',
      createdAt: isoDaysAgo(15),
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'log_01',
      businessId: DEMO_BIZ_ID,
      entityType: 'purchase_order',
      entityId: 'po_1012',
      entityLabel: 'NHS-PO-1012',
      action: 'Created draft purchase order',
      details: 'Draft created for Glacier Sealants & Chemicals Inc.',
      actorUid: 'demo_pm_02',
      actorName: 'Marcus Hale',
      createdAt: isoDaysAgo(1),
    },
    {
      id: 'log_02',
      businessId: DEMO_BIZ_ID,
      entityType: 'purchase_order',
      entityId: 'po_1011',
      entityLabel: 'NHS-PO-1011',
      action: 'Submitted for approval',
      details: 'Awaiting Business Owner approval.',
      actorUid: 'demo_pm_02',
      actorName: 'Marcus Hale',
      createdAt: isoDaysAgo(2),
    },
    {
      id: 'log_03',
      businessId: DEMO_BIZ_ID,
      entityType: 'grn',
      entityId: 'grn_3002',
      entityLabel: 'NHS-GRN-3002',
      action: 'Recorded partial delivery',
      details: 'Received 35 boxes of M10 Hex Bolts (1 damaged).',
      actorUid: 'demo_staff_04',
      actorName: 'Devon Ortiz',
      createdAt: isoDaysAgo(7),
    },
    {
      id: 'log_04',
      businessId: DEMO_BIZ_ID,
      entityType: 'invoice',
      entityId: 'inv_507',
      entityLabel: 'ASM-6044',
      action: 'Recorded partial payment',
      details: 'Logged partial installment against Atlas Strut invoice.',
      actorUid: 'demo_acc_03',
      actorName: 'Priya Nair',
      createdAt: isoDaysAgo(5),
    },
    {
      id: 'log_05',
      businessId: DEMO_BIZ_ID,
      entityType: 'purchase_order',
      entityId: 'po_1009',
      entityLabel: 'NHS-PO-1009',
      action: 'Marked as sent',
      details: 'Transmitted to Pacific Wire & Cable dispatch.',
      actorUid: 'demo_pm_02',
      actorName: 'Marcus Hale',
      createdAt: isoDaysAgo(13),
    },
  ];

  return {
    business,
    settings,
    members,
    suppliers,
    products,
    purchaseOrders,
    purchaseOrderItems,
    goodsReceipts,
    goodsReceiptItems,
    invoices,
    payments,
    stockMovements,
    documents,
    activityLogs,
  };
}
