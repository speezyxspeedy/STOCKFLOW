# STOCKFLOW Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every procurement record lives under `/businesses/{businessId}/...` and carries a matching `businessId` field. A user may only access records for a business where `/businesses/{businessId}/members/{request.auth.uid}` exists with `status == 'active'`.
2. **Role-Based Access Control (RBAC)**:
   - `owner`: Full read/write across business, team, suppliers, products, POs, GRNs, invoices, payments, documents, and settings.
   - `purchase_manager`: Manage suppliers, products, purchase orders, goods receipts, stock movements, and documents.
   - `accountant`: Manage supplier invoices, payments, and read suppliers/POs/GRNs/documents/reports.
   - `staff`: Read assigned/open purchase orders, products, suppliers, and record goods receipts and stock movements.
3. **Immutable Ownership & Audit Trails**: `businessId`, `ownerUid`, `createdAt`, `createdByUid`, `recordedByUid`, and `activity_logs` cannot be spoofed or modified after creation.
4. **Terminal PO State Locking**: `closed` and `cancelled` purchase orders cannot be modified by standard edits (only `owner` may correct metadata with explicit audit).
5. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
6. **PII Isolation**: User profiles at `/users/{userId}` can only be read or written by the owning user.

## 2. Dirty Dozen Adversarial Payloads
1. Cross-tenant supplier read from Business A into Business B.
2. Self-promotion in `/users/{uid}` changing `role` from `"staff"` to `"owner"`.
3. Creating a Purchase Order with mismatched `businessId` inside `/businesses/{bizA}/purchase_orders`.
4. Injecting an unverified email (`email_verified: false`) to create a business.
5. Shadow field injection (`isAdmin: true`) on Supplier creation.
6. Modifying `grandTotal` to a negative number on a Purchase Order.
7. Overwriting `actorUid` in `activity_logs` to impersonate another employee.
8. Updating a `cancelled` Purchase Order back to `draft` as `purchase_manager`.
9. Deleting immutable `stock_movements` records.
10. Recording a `payment` with negative amount or spoofed `recordedByUid`.
11. Injecting a 2,000-character document ID (`id poisoning`).
12. Deleting or hijacking another user's `/users/{otherUid}` profile.
