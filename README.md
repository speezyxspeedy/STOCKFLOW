# STOCKFLOW — Smart Procurement & Supplier Management SaaS

STOCKFLOW is a multi-tenant B2B procurement platform built for small and medium-sized businesses—such as hardware wholesalers, distributors, retailers, and light manufacturers—to manage their end-to-end purchasing lifecycle from one workspace.

## Features

- **Business Dashboard** — Live metrics computed from actual workspace records: total purchase value, pending POs, orders awaiting delivery, outstanding supplier payments, delayed deliveries, 6-month procurement trend, PO status distribution, top suppliers, and recent activity.
- **Supplier Management** — Directory with search, category and status filters, pagination, add/edit/archive actions, and detailed supplier profiles showing purchase history, pending balances, on-time delivery performance, and linked documents.
- **Purchase Order (PO) Management** — Auto-numbered multi-item PO builder with catalog SKU lookup, real-time subtotal/discount/tax/grand-total calculations, draft editing, duplication, printable layout, downloadable PDF generation, filters, cancellation with reason, and activity timelines.
  - Lifecycle: `Draft → Pending Approval → Approved → Sent → Partially Received → Received → Closed` (plus `Cancelled`).
- **Goods Receiving (GRN)** — Dedicated receiving workflow supporting partial deliveries across multiple shipments, separating accepted, damaged, and missing quantities, attaching delivery documents, preventing over-receiving, and updating stock exclusively through verified GRNs.
- **Supplier Invoices & Payment Ledger** — Bookkeeping module linking invoices to purchase orders with automatic balance and status computation (`Unpaid`, `Partially Paid`, `Paid`, `Overdue`), multi-installment payment recording, overpayment prevention, transaction references, and CSV exports.
- **Inventory & Reorder Intelligence** — Product catalog with SKUs, units, stock thresholds, preferred suppliers, last purchase prices, stock movement ledger, manual adjustments, and one-click conversion of low-stock suggestions into draft purchase orders.
- **Supplier Performance Scorecards** — Real on-time vs. delayed delivery counts, average delay days, completion rates, total spend, and per-SKU unit price history charts calculated directly from PO and GRN records.
- **Document Vault** — Upload, categorize, link, preview, download, and delete quotations, purchase order copies, invoices, and delivery receipts with MIME type and 20 MB file-size validation.
- **Reports & Analytics** — Date-filtered monthly purchase reports, supplier-wise spending, category distribution, outstanding payments, and formula-safe CSV exports.
- **Team & Business Settings** — Company profile, currency, PO/GRN prefixes, default tax rate, approval threshold, role assignment, and permission matrix.

## User Roles

| Role | Access Summary |
| --- | --- |
| **Business Owner** | Full access across operations, approvals, financials, team roles, and business settings. |
| **Purchase Manager** | Manage suppliers, products, purchase orders, approvals, goods receipts, and documents. |
| **Accountant** | Manage supplier invoices, record payment entries, and view procurement records/reports. |
| **Staff** | View open orders, record goods receiving notes, and attach delivery documents. |

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7
- **Backend & Storage:** Firebase Authentication (Google Sign-In), Cloud Firestore (multi-tenant), Firebase Storage
- **Charts & Exports:** Recharts, jsPDF, jspdf-autotable, CSV exporter
- **Validation & Icons:** Zod, Lucide React

## Application Routes

- `/` — Marketing landing page
- `/login` — Sign in with Google or enter Demo Mode
- `/register` — Register a new business workspace
- `/onboarding` — Initial business setup
- `/dashboard` — Procurement dashboard
- `/suppliers` & `/suppliers/:id` — Supplier directory and profile
- `/purchase-orders`, `/purchase-orders/new`, `/purchase-orders/:id` — PO listing, builder, and detail view
- `/receiving` — Goods Received Notes (GRN)
- `/invoices` — Supplier invoices
- `/payments` — Payment ledger
- `/inventory` — Product catalog, reorder suggestions, and stock movements
- `/performance` — Supplier performance scorecards & SKU price history
- `/documents` — Document vault
- `/reports` — Reports & analytics
- `/team` — Team members & role matrix
- `/settings` — Business & procurement settings

## Demo Mode (Northstar Hardware Supplies)

Click **Explore Northstar Demo** on the landing or login page to test STOCKFLOW with a realistic, pre-populated hardware wholesaler dataset:

- 8 suppliers (7 active, 1 archived)
- 25 sample SKUs with low-stock reorder triggers
- 12 purchase orders across multiple workflow stages and months
- Partial goods receipts, stock movements, supplier invoices, payment entries, documents, and audit logs
- Built-in role switcher in the top demo bar to preview permissions across all four roles

Demo data is stored strictly in your browser (`localStorage`) under `stockflow_northstar_demo_v1` and never modifies real Firestore accounts. You can restore the initial dataset anytime from **Settings → Reset Demo Data**.

## Multi-Tenant Database Architecture

All real customer records are stored in Cloud Firestore under tenant-scoped subcollections:

```text
/users/{userId}
/businesses/{businessId}
  /members/{userId}
  /suppliers/{supplierId}
  /products/{productId}
  /purchase_orders/{poId}
  /purchase_order_items/{itemId}
  /goods_receipts/{grnId}
  /goods_receipt_items/{itemId}
  /supplier_invoices/{invoiceId}
  /payments/{paymentId}
  /stock_movements/{movementId}
  /documents/{docId}
  /activity_logs/{logId}
  /business_settings/{settingId}
```

Security invariants are documented in `security_spec.md`, the schema IR is maintained in `firebase-blueprint.json`, and hardened access rules are defined in `firestore.rules`.

## Local Development

```bash
# Install dependencies
npm install

# Run development server (port 3000)
npm run dev

# Type-check codebase
npm run lint

# Build for production
npm run build

# Lint Firestore security rules
npx eslint firestore.rules
```

## Firebase Configuration Notes

- **Firebase Config:** Loaded from `firebase-applet-config.json`, which explicitly supplies the `firestoreDatabaseId`.
- **Authentication:** Google Sign-In is configured out of the box via `signInWithPopup`. To offer Email/Password authentication, enable the Email/Password provider in the Firebase Console under **Authentication → Sign-in method**.
- **Security Rules:** Review `firestore.rules` before sharing broadly to confirm approval policies, team invitation flows, and Storage bucket rules align with your organization's requirements.
- **Bookkeeping Disclaimer:** Invoice and payment modules record external/offline payment entries for bookkeeping only; no live bank transfers or online payment processing occur.

## Project Structure

```text
src/
  assets/images/        # Generated editorial imagery
  components/
    layout/AppShell.tsx # Collapsible sidebar, global search, alerts, profile menu
    ui/Primitives.tsx   # Reusable buttons, inputs, modals, pagination, ErrorBoundary
  context/AppContext.tsx# Unified Auth, Firestore live store, and isolated Demo store
  data/demoData.ts      # Northstar Hardware Supplies demo dataset
  lib/
    calculations.ts     # Totals, invoice balances, delays, scorecards, RBAC matrix
    export.ts           # PDF purchase order generator & formula-safe CSV export
    firebase.ts         # Firebase SDK initialization & structured error handler
    validation.ts       # Zod schemas, upload allowlists, safe URL/ID helpers
  pages/                # Modular route views for all 19 application routes
  types/index.ts        # Shared TypeScript domain interfaces
```
