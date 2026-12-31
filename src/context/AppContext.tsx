import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, googleProvider, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import {
  ActivityLog,
  Business,
  BusinessSettings,
  CurrencyCode,
  DocumentCategory,
  DocumentLinkedType,
  DocumentRecord,
  GoodsReceipt,
  GoodsReceiptItem,
  Payment,
  PaymentMethod,
  POStatus,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  StockMovement,
  StockMovementType,
  Supplier,
  SupplierInvoice,
  TeamMember,
  UserProfile,
  UserRole,
  WorkspaceDataset,
} from '../types';
import { buildNorthstarDemoData } from '../data/demoData';
import {
  calculateLineTotals,
  calculatePOTotals,
  computeInvoiceStatus,
  isPOAllGoodReceived,
  isPOFullyAccounted,
} from '../lib/calculations';
import { ALLOWED_UPLOAD_MIME_TYPES, generateId, MAX_UPLOAD_BYTES } from '../lib/validation';

const DEMO_STORAGE_KEY = 'stockflow_northstar_demo_v1';
const MODE_STORAGE_KEY = 'stockflow_mode_v1';

export type WorkspaceMode = 'none' | 'demo' | 'live';

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'error' | 'info';
}

export interface CreatePOInput {
  supplierId: string;
  orderDate: string;
  expectedDeliveryDate: string;
  notes?: string;
  status?: POStatus;
  items: Array<{
    productId?: string;
    productName: string;
    sku: string;
    unit: string;
    orderedQty: number;
    unitPrice: number;
    taxRate: number;
    discount: number;
  }>;
}

export interface RecordGRNInput {
  poId: string;
  receivedDate: string;
  verifiedBy: string;
  notes?: string;
  documentUrl?: string;
  lines: Array<{
    poItemId: string;
    receivedNow: number;
    damagedNow: number;
    missingNow: number;
  }>;
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  mode: WorkspaceMode;
  loadingData: boolean;
  data: WorkspaceDataset | null;
  activeRole: UserRole;
  actorName: string;
  actorUid: string;
  toasts: ToastMessage[];
  notify: (title: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;

  // Auth & workspace mode
  signInWithGoogle: () => Promise<'onboarding' | 'dashboard'>;
  logout: () => Promise<void>;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  setDemoRole: (role: UserRole) => void;
  completeOnboarding: (input: {
    name: string;
    industry?: string;
    email?: string;
    phone?: string;
    address?: string;
    taxId?: string;
    currency: CurrencyCode;
    poPrefix: string;
    defaultTaxRate: number;
  }) => Promise<void>;
  refreshData: () => Promise<void>;

  // Suppliers
  saveSupplier: (input: Omit<Supplier, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  archiveSupplier: (id: string, archive: boolean) => Promise<void>;

  // Products
  saveProduct: (input: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  adjustStock: (input: { productId: string; type: StockMovementType; quantity: number; notes?: string }) => Promise<void>;

  // Purchase Orders
  createPurchaseOrder: (input: CreatePOInput) => Promise<string>;
  updatePurchaseOrder: (poId: string, input: CreatePOInput) => Promise<void>;
  transitionPOStatus: (poId: string, nextStatus: POStatus, cancelReason?: string) => Promise<void>;
  duplicatePurchaseOrder: (poId: string) => Promise<string>;
  deleteDraftPO: (poId: string) => Promise<void>;

  // Goods Receiving
  recordGoodsReceipt: (input: RecordGRNInput) => Promise<string>;

  // Invoices & Payments
  createInvoice: (input: {
    invoiceNumber: string;
    poId: string;
    invoiceDate: string;
    dueDate: string;
    amount: number;
    notes?: string;
  }) => Promise<string>;
  recordPayment: (input: {
    invoiceId: string;
    amount: number;
    paymentDate: string;
    method: PaymentMethod;
    reference?: string;
    notes?: string;
  }) => Promise<string>;

  // Documents
  uploadDocument: (input: {
    file: File;
    category: DocumentCategory;
    linkedType: DocumentLinkedType;
    linkedId?: string;
    linkedLabel?: string;
  }) => Promise<string>;
  deleteDocument: (docId: string) => Promise<void>;

  // Settings & Team
  updateSettings: (input: {
    business: Partial<Pick<Business, 'name' | 'industry' | 'email' | 'phone' | 'address' | 'taxId' | 'currency' | 'poPrefix' | 'defaultTaxRate'>>;
    settings: Partial<Pick<BusinessSettings, 'defaultPaymentTerms' | 'poPrefix' | 'grnPrefix' | 'defaultTaxRate' | 'requireApprovalAbove' | 'currency'>>;
  }) => Promise<void>;
  inviteTeamMember: (input: { email: string; displayName: string; role: UserRole }) => Promise<void>;
  updateMemberRole: (memberId: string, role: UserRole, status: TeamMember['status']) => Promise<void>;
  removeMember: (memberId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function normalizeTimestamp(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return new Date((val as { seconds: number }).seconds * 1000).toISOString();
  }
  return new Date().toISOString();
}

function loadDemoFromStorage(): WorkspaceDataset {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceDataset;
      if (parsed?.business?.id === 'demo_northstar_hardware') {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean demo data
  }
  const fresh = buildNorthstarDemoData();
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore storage quota errors
  }
  return fresh;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<WorkspaceMode>(() => {
    try {
      return localStorage.getItem(MODE_STORAGE_KEY) === 'demo' ? 'demo' : 'none';
    } catch {
      return 'none';
    }
  });
  const [demoRole, setDemoRoleState] = useState<UserRole>('owner');
  const [data, setData] = useState<WorkspaceDataset | null>(() => {
    try {
      return localStorage.getItem(MODE_STORAGE_KEY) === 'demo' ? loadDemoFromStorage() : null;
    } catch {
      return null;
    }
  });
  const [loadingData, setLoadingData] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((title: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const persistDemo = useCallback((updater: (prev: WorkspaceDataset) => WorkspaceDataset) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const loadLiveWorkspace = useCallback(async (businessId: string) => {
    setLoadingData(true);
    try {
      const bizSnap = await getDoc(doc(db, 'businesses', businessId));
      if (!bizSnap.exists()) {
        setData(null);
        return;
      }
      const bizRaw = bizSnap.data();
      const business: Business = {
        id: bizSnap.id,
        name: bizRaw.name,
        industry: bizRaw.industry,
        email: bizRaw.email,
        phone: bizRaw.phone,
        address: bizRaw.address,
        taxId: bizRaw.taxId,
        currency: bizRaw.currency || 'USD',
        ownerUid: bizRaw.ownerUid,
        poPrefix: bizRaw.poPrefix || 'PO',
        defaultTaxRate: Number(bizRaw.defaultTaxRate ?? 0),
        createdAt: normalizeTimestamp(bizRaw.createdAt),
        updatedAt: bizRaw.updatedAt ? normalizeTimestamp(bizRaw.updatedAt) : undefined,
      };

      const fetchCol = async <T,>(sub: string, max = 300): Promise<T[]> => {
        const path = `businesses/${businessId}/${sub}`;
        try {
          const q = query(collection(db, path), where('businessId', '==', businessId), limit(max));
          const snap = await getDocs(q);
          return snap.docs.map((d) => {
            const raw = d.data();
            return {
              ...raw,
              id: d.id,
              createdAt: raw.createdAt ? normalizeTimestamp(raw.createdAt) : undefined,
              updatedAt: raw.updatedAt ? normalizeTimestamp(raw.updatedAt) : undefined,
            } as T;
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      };

      const [
        settingsList,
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
      ] = await Promise.all([
        fetchCol<BusinessSettings>('business_settings', 5),
        fetchCol<TeamMember>('members', 100),
        fetchCol<Supplier>('suppliers', 200),
        fetchCol<Product>('products', 400),
        fetchCol<PurchaseOrder>('purchase_orders', 300),
        fetchCol<PurchaseOrderItem>('purchase_order_items', 1000),
        fetchCol<GoodsReceipt>('goods_receipts', 300),
        fetchCol<GoodsReceiptItem>('goods_receipt_items', 1000),
        fetchCol<SupplierInvoice>('supplier_invoices', 300),
        fetchCol<Payment>('payments', 400),
        fetchCol<StockMovement>('stock_movements', 400),
        fetchCol<DocumentRecord>('documents', 200),
        fetchCol<ActivityLog>('activity_logs', 150),
      ]);

      const settings: BusinessSettings = settingsList[0] || {
        id: 'default',
        businessId,
        defaultPaymentTerms: 'Net 30',
        poPrefix: business.poPrefix,
        grnPrefix: 'GRN',
        defaultTaxRate: business.defaultTaxRate,
        requireApprovalAbove: 5000,
        currency: business.currency,
      };

      purchaseOrders.sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || ''));
      goodsReceipts.sort((a, b) => (b.receivedDate || '').localeCompare(a.receivedDate || ''));
      invoices.sort((a, b) => (b.invoiceDate || '').localeCompare(a.invoiceDate || ''));
      payments.sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
      stockMovements.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      documents.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      activityLogs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      setData({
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
      });
    } catch (err) {
      console.error(err);
      notify('Unable to load workspace data from Firestore.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  // Listen to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      const demoActive = localStorage.getItem(MODE_STORAGE_KEY) === 'demo';
      try {
        const profSnap = await getDoc(doc(db, 'users', user.uid));
        if (profSnap.exists()) {
          const raw = profSnap.data();
          const profile: UserProfile = {
            uid: raw.uid,
            email: raw.email,
            displayName: raw.displayName,
            businessId: raw.businessId,
            role: raw.role,
            status: raw.status,
            createdAt: normalizeTimestamp(raw.createdAt),
            updatedAt: raw.updatedAt ? normalizeTimestamp(raw.updatedAt) : undefined,
          };
          setUserProfile(profile);
          if (!demoActive && profile.businessId) {
            setMode('live');
            await loadLiveWorkspace(profile.businessId);
          }
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        console.error('Failed loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [loadLiveWorkspace]);

  const activeRole: UserRole = mode === 'demo' ? demoRole : userProfile?.role || 'owner';
  const actorName =
    mode === 'demo'
      ? data?.members.find((m) => m.role === demoRole)?.displayName || 'Claire Bennett'
      : userProfile?.displayName || firebaseUser?.displayName || firebaseUser?.email || 'User';
  const actorUid =
    mode === 'demo'
      ? data?.members.find((m) => m.role === demoRole)?.id || 'demo_owner_01'
      : firebaseUser?.uid || '';

  const signInWithGoogle = useCallback(async (): Promise<'onboarding' | 'dashboard'> => {
    const cred = await signInWithPopup(auth, googleProvider);
    const user = cred.user;
    localStorage.removeItem(MODE_STORAGE_KEY);

    const userRef = doc(db, 'users', user.uid);
    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    if (snap && snap.exists()) {
      const raw = snap.data();
      const profile: UserProfile = {
        uid: raw.uid,
        email: raw.email,
        displayName: raw.displayName,
        businessId: raw.businessId,
        role: raw.role,
        status: raw.status,
        createdAt: normalizeTimestamp(raw.createdAt),
      };
      setUserProfile(profile);
      if (profile.businessId) {
        setMode('live');
        await loadLiveWorkspace(profile.businessId);
        return 'dashboard';
      }
      setMode('none');
      return 'onboarding';
    }

    const newProfile = {
      uid: user.uid,
      email: user.email || '',
      displayName: (user.displayName || user.email?.split('@')[0] || 'Business Owner').slice(0, 100),
      role: 'owner' as const,
      status: 'active' as const,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef, newProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
    }
    setUserProfile({
      ...newProfile,
      createdAt: new Date().toISOString(),
    });
    setMode('none');
    return 'onboarding';
  }, [loadLiveWorkspace]);

  const logout = useCallback(async () => {
    localStorage.removeItem(MODE_STORAGE_KEY);
    setMode('none');
    setData(null);
    setUserProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
    notify('Signed out successfully.', 'info');
  }, [notify]);

  const enterDemoMode = useCallback(() => {
    localStorage.setItem(MODE_STORAGE_KEY, 'demo');
    setMode('demo');
    setDemoRoleState('owner');
    setData(loadDemoFromStorage());
    notify('Exploring Northstar Hardware Supplies demo workspace.', 'info');
  }, [notify]);

  const exitDemoMode = useCallback(() => {
    localStorage.removeItem(MODE_STORAGE_KEY);
    if (userProfile?.businessId) {
      setMode('live');
      loadLiveWorkspace(userProfile.businessId);
    } else {
      setMode('none');
      setData(null);
    }
  }, [loadLiveWorkspace, userProfile]);

  const resetDemoData = useCallback(() => {
    const fresh = buildNorthstarDemoData();
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    setData(fresh);
    notify('Demo workspace reset to initial Northstar dataset.', 'success');
  }, [notify]);

  const setDemoRole = useCallback(
    (role: UserRole) => {
      setDemoRoleState(role);
      notify(`Viewing demo as ${role.replace('_', ' ')}.`, 'info');
    },
    [notify]
  );

  const completeOnboarding = useCallback(
    async (input: {
      name: string;
      industry?: string;
      email?: string;
      phone?: string;
      address?: string;
      taxId?: string;
      currency: CurrencyCode;
      poPrefix: string;
      defaultTaxRate: number;
    }) => {
      const user = auth.currentUser;
      if (!user) throw new Error('You must be signed in to create a business.');

      const businessId = generateId('biz');
      const batch = writeBatch(db);
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Business Owner').slice(0, 100);

      batch.set(doc(db, 'businesses', businessId), {
        name: input.name.trim(),
        industry: input.industry?.trim() || '',
        email: input.email?.trim() || user.email || '',
        phone: input.phone?.trim() || '',
        address: input.address?.trim() || '',
        taxId: input.taxId?.trim() || '',
        currency: input.currency,
        ownerUid: user.uid,
        poPrefix: input.poPrefix.trim().toUpperCase(),
        defaultTaxRate: Number(input.defaultTaxRate) || 0,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'businesses', businessId, 'members', user.uid), {
        uid: user.uid,
        email: user.email || '',
        displayName,
        role: 'owner',
        status: 'active',
        businessId,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'businesses', businessId, 'business_settings', 'default'), {
        businessId,
        defaultPaymentTerms: 'Net 30',
        poPrefix: input.poPrefix.trim().toUpperCase(),
        grnPrefix: 'GRN',
        defaultTaxRate: Number(input.defaultTaxRate) || 0,
        requireApprovalAbove: 5000,
        currency: input.currency,
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', user.uid), {
        businessId,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'businesses', businessId, 'activity_logs', generateId('log')), {
        businessId,
        entityType: 'business',
        entityId: businessId,
        entityLabel: input.name.trim(),
        action: 'Workspace created',
        details: 'Initialized business profile and owner membership.',
        actorUid: user.uid,
        actorName: displayName,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}`);
      }

      setUserProfile((prev) =>
        prev
          ? { ...prev, businessId }
          : {
              uid: user.uid,
              email: user.email || '',
              displayName,
              businessId,
              role: 'owner',
              status: 'active',
              createdAt: new Date().toISOString(),
            }
      );
      localStorage.removeItem(MODE_STORAGE_KEY);
      setMode('live');
      await loadLiveWorkspace(businessId);
      notify(`${input.name} workspace is ready.`, 'success');
    },
    [loadLiveWorkspace, notify]
  );

  const refreshData = useCallback(async () => {
    if (mode === 'live' && userProfile?.businessId) {
      await loadLiveWorkspace(userProfile.businessId);
    } else if (mode === 'demo') {
      setData(loadDemoFromStorage());
    }
  }, [loadLiveWorkspace, mode, userProfile]);

  const makeLog = useCallback(
    (entityType: string, entityId: string, entityLabel: string, action: string, details: string): ActivityLog => ({
      id: generateId('log'),
      businessId: data?.business.id || '',
      entityType,
      entityId,
      entityLabel: entityLabel.slice(0, 120),
      action: action.slice(0, 80),
      details: details.slice(0, 500),
      actorUid: actorUid || 'system',
      actorName: actorName.slice(0, 100),
      createdAt: new Date().toISOString(),
    }),
    [actorName, actorUid, data?.business.id]
  );

  // ---- Suppliers ----
  const saveSupplier = useCallback(
    async (input: Omit<Supplier, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      if (!data) throw new Error('No active workspace.');
      const id = existingId || generateId('sup');
      const businessId = data.business.id;
      const now = new Date().toISOString();

      if (mode === 'demo') {
        persistDemo((prev) => {
          const exists = prev.suppliers.some((s) => s.id === id);
          const nextSup: Supplier = exists
            ? { ...prev.suppliers.find((s) => s.id === id)!, ...input, updatedAt: now }
            : { ...input, id, businessId, createdAt: now };
          const suppliers = exists
            ? prev.suppliers.map((s) => (s.id === id ? nextSup : s))
            : [nextSup, ...prev.suppliers];
          const log = makeLog('supplier', id, input.companyName, exists ? 'Updated supplier' : 'Added supplier', input.paymentTerms);
          return { ...prev, suppliers, activityLogs: [log, ...prev.activityLogs] };
        });
        notify(existingId ? 'Supplier updated.' : 'Supplier added.');
        return id;
      }

      const path = `businesses/${businessId}/suppliers/${id}`;
      const batch = writeBatch(db);
      const clean = {
        businessId,
        name: input.name,
        companyName: input.companyName,
        contactPerson: input.contactPerson || '',
        phone: input.phone || '',
        email: input.email || '',
        address: input.address || '',
        gstin: input.gstin || '',
        categories: (input.categories || []).slice(0, 10),
        paymentTerms: input.paymentTerms,
        notes: input.notes || '',
        status: input.status,
      };
      if (existingId) {
        batch.update(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
      } else {
        batch.set(doc(db, path), { ...clean, createdAt: serverTimestamp() });
      }
      batch.set(doc(db, `businesses/${businessId}/activity_logs`, generateId('log')), {
        businessId,
        entityType: 'supplier',
        entityId: id,
        entityLabel: input.companyName,
        action: existingId ? 'Updated supplier' : 'Added supplier',
        details: input.paymentTerms,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
      await loadLiveWorkspace(businessId);
      notify(existingId ? 'Supplier updated.' : 'Supplier added.');
      return id;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const archiveSupplier = useCallback(
    async (id: string, archive: boolean) => {
      if (!data) return;
      const sup = data.suppliers.find((s) => s.id === id);
      if (!sup) return;
      await saveSupplier(
        {
          name: sup.name,
          companyName: sup.companyName,
          contactPerson: sup.contactPerson,
          phone: sup.phone,
          email: sup.email,
          address: sup.address,
          gstin: sup.gstin,
          categories: sup.categories,
          paymentTerms: sup.paymentTerms,
          notes: sup.notes,
          status: archive ? 'archived' : 'active',
        },
        id
      );
    },
    [data, saveSupplier]
  );

  // ---- Products ----
  const saveProduct = useCallback(
    async (input: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      if (!data) throw new Error('No active workspace.');
      const id = existingId || generateId('prod');
      const businessId = data.business.id;
      const now = new Date().toISOString();

      if (mode === 'demo') {
        persistDemo((prev) => {
          const exists = prev.products.some((p) => p.id === id);
          const nextProd: Product = exists
            ? { ...prev.products.find((p) => p.id === id)!, ...input, updatedAt: now }
            : { ...input, id, businessId, createdAt: now };
          const products = exists
            ? prev.products.map((p) => (p.id === id ? nextProd : p))
            : [nextProd, ...prev.products];
          const log = makeLog('product', id, input.sku, exists ? 'Updated product' : 'Added product', input.name);
          return { ...prev, products, activityLogs: [log, ...prev.activityLogs] };
        });
        notify(existingId ? 'Product updated.' : 'Product added.');
        return id;
      }

      const path = `businesses/${businessId}/products/${id}`;
      const batch = writeBatch(db);
      const clean = {
        businessId,
        name: input.name,
        sku: input.sku,
        category: input.category || '',
        unit: input.unit,
        currentStock: Number(input.currentStock),
        minStockThreshold: Number(input.minStockThreshold),
        reorderQty: Number(input.reorderQty || 0),
        preferredSupplierId: input.preferredSupplierId || '',
        lastPurchasePrice: Number(input.lastPurchasePrice),
        status: input.status,
      };
      if (existingId) {
        batch.update(doc(db, path), { ...clean, updatedAt: serverTimestamp() });
      } else {
        batch.set(doc(db, path), { ...clean, createdAt: serverTimestamp() });
      }
      batch.set(doc(db, `businesses/${businessId}/activity_logs`, generateId('log')), {
        businessId,
        entityType: 'product',
        entityId: id,
        entityLabel: input.sku,
        action: existingId ? 'Updated product' : 'Added product',
        details: input.name,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
      }
      await loadLiveWorkspace(businessId);
      notify(existingId ? 'Product updated.' : 'Product added.');
      return id;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const adjustStock = useCallback(
    async (input: { productId: string; type: StockMovementType; quantity: number; notes?: string }) => {
      if (!data) return;
      const product = data.products.find((p) => p.id === input.productId);
      if (!product) throw new Error('Product not found.');
      const delta = input.type === 'adjustment_in' || input.type === 'grn_in' ? input.quantity : -input.quantity;
      const newStock = Math.max(0, product.currentStock + delta);
      const movementId = generateId('sm');
      const businessId = data.business.id;
      const now = new Date().toISOString();

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          products: prev.products.map((p) => (p.id === product.id ? { ...p, currentStock: newStock, updatedAt: now } : p)),
          stockMovements: [
            {
              id: movementId,
              businessId,
              productId: product.id,
              productName: product.name,
              sku: product.sku,
              type: input.type,
              quantity: input.quantity,
              previousStock: product.currentStock,
              newStock,
              referenceType: 'manual',
              notes: input.notes || '',
              createdByUid: actorUid,
              createdAt: now,
            },
            ...prev.stockMovements,
          ],
          activityLogs: [
            makeLog('product', product.id, product.sku, 'Adjusted stock', `${product.currentStock} → ${newStock}`),
            ...prev.activityLogs,
          ],
        }));
        notify(`Stock adjusted for ${product.sku}.`);
        return;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, `businesses/${businessId}/products/${product.id}`), {
        currentStock: newStock,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, `businesses/${businessId}/stock_movements/${movementId}`), {
        businessId,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: input.type,
        quantity: input.quantity,
        previousStock: product.currentStock,
        newStock,
        referenceType: 'manual',
        notes: input.notes || '',
        createdByUid: actorUid,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}/stock_movements`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Stock adjusted for ${product.sku}.`);
    },
    [actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  // ---- Purchase Orders ----
  const createPurchaseOrder = useCallback(
    async (input: CreatePOInput) => {
      if (!data) throw new Error('No active workspace.');
      const supplier = data.suppliers.find((s) => s.id === input.supplierId);
      if (!supplier) throw new Error('Selected supplier not found.');

      const businessId = data.business.id;
      const poId = generateId('po');
      const nextNum = 1001 + data.purchaseOrders.length + Math.floor(Math.random() * 20);
      const poNumber = `${data.settings.poPrefix || data.business.poPrefix}-${nextNum}`;
      const totals = calculatePOTotals(input.items);
      const status: POStatus = input.status || 'draft';
      const now = new Date().toISOString();

      const itemDocs: PurchaseOrderItem[] = input.items.map((item) => {
        const { lineTotal } = calculateLineTotals(item);
        return {
          id: generateId('poi'),
          businessId,
          poId,
          productId: item.productId || '',
          productName: item.productName,
          sku: item.sku,
          unit: item.unit,
          orderedQty: item.orderedQty,
          receivedQty: 0,
          damagedQty: 0,
          missingQty: 0,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          discount: item.discount,
          lineTotal,
        };
      });

      const poObj: PurchaseOrder = {
        id: poId,
        businessId,
        poNumber,
        supplierId: supplier.id,
        supplierName: supplier.companyName,
        status,
        orderDate: input.orderDate,
        expectedDeliveryDate: input.expectedDeliveryDate,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        discountTotal: totals.discountTotal,
        grandTotal: totals.grandTotal,
        itemCount: itemDocs.length,
        notes: input.notes || '',
        createdByUid: actorUid,
        createdAt: now,
      };

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          purchaseOrders: [poObj, ...prev.purchaseOrders],
          purchaseOrderItems: [...itemDocs, ...prev.purchaseOrderItems],
          activityLogs: [
            makeLog('purchase_order', poId, poNumber, 'Created purchase order', `Total ${totals.grandTotal.toFixed(2)} for ${supplier.companyName}`),
            ...prev.activityLogs,
          ],
        }));
        notify(`Created ${poNumber}.`);
        return poId;
      }

      const batch = writeBatch(db);
      batch.set(doc(db, `businesses/${businessId}/purchase_orders/${poId}`), {
        businessId,
        poNumber,
        supplierId: supplier.id,
        supplierName: supplier.companyName,
        status,
        orderDate: input.orderDate,
        expectedDeliveryDate: input.expectedDeliveryDate,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        discountTotal: totals.discountTotal,
        grandTotal: totals.grandTotal,
        itemCount: itemDocs.length,
        notes: input.notes || '',
        createdByUid: actorUid,
        createdAt: serverTimestamp(),
      });
      for (const item of itemDocs) {
        batch.set(doc(db, `businesses/${businessId}/purchase_order_items/${item.id}`), item);
      }
      batch.set(doc(db, `businesses/${businessId}/activity_logs/${generateId('log')}`), {
        businessId,
        entityType: 'purchase_order',
        entityId: poId,
        entityLabel: poNumber,
        action: 'Created purchase order',
        details: `Created for ${supplier.companyName}`,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}/purchase_orders/${poId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Created ${poNumber}.`);
      return poId;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const updatePurchaseOrder = useCallback(
    async (poId: string, input: CreatePOInput) => {
      if (!data) return;
      const existingPO = data.purchaseOrders.find((p) => p.id === poId);
      if (!existingPO) throw new Error('Purchase order not found.');
      if (existingPO.status !== 'draft') throw new Error('Only draft purchase orders can be edited.');
      const supplier = data.suppliers.find((s) => s.id === input.supplierId);
      if (!supplier) throw new Error('Supplier not found.');

      const businessId = data.business.id;
      const totals = calculatePOTotals(input.items);
      const now = new Date().toISOString();

      const newItems: PurchaseOrderItem[] = input.items.map((item) => {
        const { lineTotal } = calculateLineTotals(item);
        return {
          id: generateId('poi'),
          businessId,
          poId,
          productId: item.productId || '',
          productName: item.productName,
          sku: item.sku,
          unit: item.unit,
          orderedQty: item.orderedQty,
          receivedQty: 0,
          damagedQty: 0,
          missingQty: 0,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          discount: item.discount,
          lineTotal,
        };
      });

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId
              ? {
                  ...p,
                  supplierId: supplier.id,
                  supplierName: supplier.companyName,
                  orderDate: input.orderDate,
                  expectedDeliveryDate: input.expectedDeliveryDate,
                  subtotal: totals.subtotal,
                  taxTotal: totals.taxTotal,
                  discountTotal: totals.discountTotal,
                  grandTotal: totals.grandTotal,
                  itemCount: newItems.length,
                  notes: input.notes || '',
                  updatedAt: now,
                }
              : p
          ),
          purchaseOrderItems: [...prev.purchaseOrderItems.filter((i) => i.poId !== poId), ...newItems],
          activityLogs: [makeLog('purchase_order', poId, existingPO.poNumber, 'Edited draft PO', `Updated ${newItems.length} items`), ...prev.activityLogs],
        }));
        notify(`Updated ${existingPO.poNumber}.`);
        return;
      }

      const oldItems = data.purchaseOrderItems.filter((i) => i.poId === poId);
      const batch = writeBatch(db);
      batch.update(doc(db, `businesses/${businessId}/purchase_orders/${poId}`), {
        supplierId: supplier.id,
        supplierName: supplier.companyName,
        orderDate: input.orderDate,
        expectedDeliveryDate: input.expectedDeliveryDate,
        subtotal: totals.subtotal,
        taxTotal: totals.taxTotal,
        discountTotal: totals.discountTotal,
        grandTotal: totals.grandTotal,
        itemCount: newItems.length,
        notes: input.notes || '',
        updatedAt: serverTimestamp(),
      });
      for (const old of oldItems) {
        batch.delete(doc(db, `businesses/${businessId}/purchase_order_items/${old.id}`));
      }
      for (const item of newItems) {
        batch.set(doc(db, `businesses/${businessId}/purchase_order_items/${item.id}`), item);
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}/purchase_orders/${poId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Updated ${existingPO.poNumber}.`);
    },
    [data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const transitionPOStatus = useCallback(
    async (poId: string, nextStatus: POStatus, cancelReason?: string) => {
      if (!data) return;
      const po = data.purchaseOrders.find((p) => p.id === poId);
      if (!po) return;
      if (['closed', 'cancelled'].includes(po.status)) {
        throw new Error('Closed or cancelled purchase orders cannot change status.');
      }

      const businessId = data.business.id;
      const now = new Date().toISOString();
      const actionText =
        nextStatus === 'cancelled'
          ? `Cancelled (${cancelReason || 'No reason'})`
          : `Moved status to ${nextStatus.replace('_', ' ')}`;

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === poId
              ? {
                  ...p,
                  status: nextStatus,
                  cancelReason: nextStatus === 'cancelled' ? cancelReason || '' : p.cancelReason,
                  actualDeliveryDate: nextStatus === 'received' && !p.actualDeliveryDate ? now.slice(0, 10) : p.actualDeliveryDate,
                  updatedAt: now,
                }
              : p
          ),
          activityLogs: [makeLog('purchase_order', poId, po.poNumber, actionText, ''), ...prev.activityLogs],
        }));
        notify(`${po.poNumber} updated to ${nextStatus.replace('_', ' ')}.`);
        return;
      }

      const batch = writeBatch(db);
      const updates: Record<string, unknown> = { status: nextStatus, updatedAt: serverTimestamp() };
      if (nextStatus === 'cancelled') updates.cancelReason = cancelReason || '';
      if (nextStatus === 'received' && !po.actualDeliveryDate) updates.actualDeliveryDate = now.slice(0, 10);
      batch.update(doc(db, `businesses/${businessId}/purchase_orders/${poId}`), updates);
      batch.set(doc(db, `businesses/${businessId}/activity_logs/${generateId('log')}`), {
        businessId,
        entityType: 'purchase_order',
        entityId: poId,
        entityLabel: po.poNumber,
        action: actionText.slice(0, 80),
        details: cancelReason || '',
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}/purchase_orders/${poId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`${po.poNumber} updated to ${nextStatus.replace('_', ' ')}.`);
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const duplicatePurchaseOrder = useCallback(
    async (poId: string) => {
      if (!data) throw new Error('No active workspace.');
      const po = data.purchaseOrders.find((p) => p.id === poId);
      if (!po) throw new Error('Purchase order not found.');
      const items = data.purchaseOrderItems.filter((i) => i.poId === poId);
      const today = new Date().toISOString().slice(0, 10);
      const exp = new Date();
      exp.setDate(exp.getDate() + 14);
      return createPurchaseOrder({
        supplierId: po.supplierId,
        orderDate: today,
        expectedDeliveryDate: exp.toISOString().slice(0, 10),
        notes: po.notes ? `Duplicated from ${po.poNumber}. ${po.notes}` : `Duplicated from ${po.poNumber}.`,
        status: 'draft',
        items: items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          sku: i.sku,
          unit: i.unit,
          orderedQty: i.orderedQty,
          unitPrice: i.unitPrice,
          taxRate: i.taxRate,
          discount: i.discount,
        })),
      });
    },
    [createPurchaseOrder, data]
  );

  const deleteDraftPO = useCallback(
    async (poId: string) => {
      if (!data) return;
      const po = data.purchaseOrders.find((p) => p.id === poId);
      if (!po || po.status !== 'draft') throw new Error('Only draft POs can be deleted.');
      const businessId = data.business.id;

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          purchaseOrders: prev.purchaseOrders.filter((p) => p.id !== poId),
          purchaseOrderItems: prev.purchaseOrderItems.filter((i) => i.poId !== poId),
          activityLogs: [makeLog('purchase_order', poId, po.poNumber, 'Deleted draft PO', ''), ...prev.activityLogs],
        }));
        notify(`Deleted draft ${po.poNumber}.`);
        return;
      }

      const items = data.purchaseOrderItems.filter((i) => i.poId === poId);
      const batch = writeBatch(db);
      batch.delete(doc(db, `businesses/${businessId}/purchase_orders/${poId}`));
      for (const item of items) {
        batch.delete(doc(db, `businesses/${businessId}/purchase_order_items/${item.id}`));
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `businesses/${businessId}/purchase_orders/${poId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Deleted draft ${po.poNumber}.`);
    },
    [data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  // ---- Goods Receiving (GRN) ----
  const recordGoodsReceipt = useCallback(
    async (input: RecordGRNInput) => {
      if (!data) throw new Error('No active workspace.');
      const po = data.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) throw new Error('Purchase order not found.');

      const businessId = data.business.id;
      const poItems = data.purchaseOrderItems.filter((i) => i.poId === po.id);
      const grnId = generateId('grn');
      const grnNumber = `${data.settings.grnPrefix || 'GRN'}-${3001 + data.goodsReceipts.length}`;
      const now = new Date().toISOString();

      let totalReceivedQty = 0;
      let totalDamagedQty = 0;
      let totalMissingQty = 0;

      const updatedPOItems = poItems.map((pi) => {
        const line = input.lines.find((l) => l.poItemId === pi.id);
        if (!line) return pi;
        const remaining = Math.max(0, pi.orderedQty - (pi.receivedQty + pi.damagedQty + (pi.missingQty || 0)));
        const attempt = line.receivedNow + line.damagedNow + line.missingNow;
        if (attempt > remaining) {
          throw new Error(`Quantities for ${pi.sku} exceed remaining ordered balance (${remaining}).`);
        }
        totalReceivedQty += line.receivedNow;
        totalDamagedQty += line.damagedNow;
        totalMissingQty += line.missingNow;
        return {
          ...pi,
          receivedQty: pi.receivedQty + line.receivedNow,
          damagedQty: pi.damagedQty + line.damagedNow,
          missingQty: (pi.missingQty || 0) + line.missingNow,
        };
      });

      if (totalReceivedQty + totalDamagedQty + totalMissingQty <= 0) {
        throw new Error('Enter at least one received, damaged, or missing quantity.');
      }

      const grnItems: GoodsReceiptItem[] = input.lines
        .filter((l) => l.receivedNow + l.damagedNow + l.missingNow > 0)
        .map((l) => {
          const pi = poItems.find((x) => x.id === l.poItemId)!;
          return {
            id: generateId('grni'),
            businessId,
            grnId,
            poId: po.id,
            poItemId: pi.id,
            productId: pi.productId || '',
            productName: pi.productName,
            sku: pi.sku,
            orderedQty: pi.orderedQty,
            receivedQty: l.receivedNow,
            damagedQty: l.damagedNow,
            missingQty: l.missingNow,
          };
        });

      const fullyAccounted = isPOFullyAccounted(updatedPOItems);
      const allGood = isPOAllGoodReceived(updatedPOItems);
      const newPOStatus: POStatus = fullyAccounted || allGood ? 'received' : 'partially_received';

      const grnHeader: GoodsReceipt = {
        id: grnId,
        businessId,
        grnNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        receivedDate: input.receivedDate,
        verifiedBy: input.verifiedBy,
        verifiedByUid: actorUid,
        notes: input.notes || '',
        documentUrl: input.documentUrl || '',
        totalReceivedQty,
        totalDamagedQty,
        totalMissingQty,
        createdAt: now,
      };

      const stockMovementsToAdd: StockMovement[] = [];
      const productStockUpdates: Array<{ id: string; newStock: number }> = [];

      for (const l of input.lines) {
        if (l.receivedNow <= 0) continue;
        const pi = poItems.find((x) => x.id === l.poItemId);
        if (!pi?.productId) continue;
        const prod = data.products.find((p) => p.id === pi.productId);
        if (!prod) continue;
        const prevStock = prod.currentStock;
        const nextStock = prevStock + l.receivedNow;
        productStockUpdates.push({ id: prod.id, newStock: nextStock });
        stockMovementsToAdd.push({
          id: generateId('sm'),
          businessId,
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          type: 'grn_in',
          quantity: l.receivedNow,
          previousStock: prevStock,
          newStock: nextStock,
          referenceType: 'grn',
          referenceId: grnNumber,
          notes: `Received via ${grnNumber} (${po.poNumber})`,
          createdByUid: actorUid,
          createdAt: now,
        });
      }

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          goodsReceipts: [grnHeader, ...prev.goodsReceipts],
          goodsReceiptItems: [...grnItems, ...prev.goodsReceiptItems],
          purchaseOrderItems: prev.purchaseOrderItems.map((old) => updatedPOItems.find((u) => u.id === old.id) || old),
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === po.id
              ? {
                  ...p,
                  status: newPOStatus,
                  actualDeliveryDate: newPOStatus === 'received' ? input.receivedDate : p.actualDeliveryDate,
                  updatedAt: now,
                }
              : p
          ),
          products: prev.products.map((prod) => {
            const upd = productStockUpdates.find((u) => u.id === prod.id);
            return upd ? { ...prod, currentStock: upd.newStock, updatedAt: now } : prod;
          }),
          stockMovements: [...stockMovementsToAdd, ...prev.stockMovements],
          activityLogs: [
            makeLog(
              'grn',
              grnId,
              grnNumber,
              `Recorded ${newPOStatus === 'received' ? 'final' : 'partial'} delivery`,
              `${totalReceivedQty} received, ${totalDamagedQty} damaged, ${totalMissingQty} missing on ${po.poNumber}`
            ),
            ...prev.activityLogs,
          ],
        }));
        notify(`Recorded ${grnNumber}. Inventory updated.`);
        return grnId;
      }

      const batch = writeBatch(db);
      batch.set(doc(db, `businesses/${businessId}/goods_receipts/${grnId}`), {
        businessId,
        grnNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        receivedDate: input.receivedDate,
        verifiedBy: input.verifiedBy,
        verifiedByUid: actorUid,
        notes: input.notes || '',
        documentUrl: input.documentUrl || '',
        totalReceivedQty,
        totalDamagedQty,
        totalMissingQty,
        createdAt: serverTimestamp(),
      });
      for (const gi of grnItems) {
        batch.set(doc(db, `businesses/${businessId}/goods_receipt_items/${gi.id}`), gi);
      }
      for (const upi of updatedPOItems) {
        batch.update(doc(db, `businesses/${businessId}/purchase_order_items/${upi.id}`), {
          receivedQty: upi.receivedQty,
          damagedQty: upi.damagedQty,
          missingQty: upi.missingQty || 0,
        });
      }
      const poUpdates: Record<string, unknown> = { status: newPOStatus, updatedAt: serverTimestamp() };
      if (newPOStatus === 'received') poUpdates.actualDeliveryDate = input.receivedDate;
      batch.update(doc(db, `businesses/${businessId}/purchase_orders/${po.id}`), poUpdates);

      for (const upd of productStockUpdates) {
        batch.update(doc(db, `businesses/${businessId}/products/${upd.id}`), {
          currentStock: upd.newStock,
          updatedAt: serverTimestamp(),
        });
      }
      for (const sm of stockMovementsToAdd) {
        batch.set(doc(db, `businesses/${businessId}/stock_movements/${sm.id}`), {
          ...sm,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, `businesses/${businessId}/activity_logs/${generateId('log')}`), {
        businessId,
        entityType: 'grn',
        entityId: grnId,
        entityLabel: grnNumber,
        action: `Recorded ${newPOStatus === 'received' ? 'final' : 'partial'} delivery`,
        details: `${totalReceivedQty} received on ${po.poNumber}`,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}/goods_receipts/${grnId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Recorded ${grnNumber}. Inventory updated.`);
      return grnId;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  // ---- Invoices & Payments ----
  const createInvoice = useCallback(
    async (input: {
      invoiceNumber: string;
      poId: string;
      invoiceDate: string;
      dueDate: string;
      amount: number;
      notes?: string;
    }) => {
      if (!data) throw new Error('No active workspace.');
      const po = data.purchaseOrders.find((p) => p.id === input.poId);
      if (!po) throw new Error('Linked purchase order not found.');

      const businessId = data.business.id;
      const id = generateId('inv');
      const { balance, status } = computeInvoiceStatus(input.amount, 0, input.dueDate);
      const now = new Date().toISOString();

      const inv: SupplierInvoice = {
        id,
        businessId,
        invoiceNumber: input.invoiceNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        amount: input.amount,
        amountPaid: 0,
        balance,
        status,
        notes: input.notes || '',
        createdAt: now,
      };

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          invoices: [inv, ...prev.invoices],
          activityLogs: [makeLog('invoice', id, input.invoiceNumber, 'Recorded supplier invoice', `Linked to ${po.poNumber}`), ...prev.activityLogs],
        }));
        notify(`Recorded invoice ${input.invoiceNumber}.`);
        return id;
      }

      const batch = writeBatch(db);
      batch.set(doc(db, `businesses/${businessId}/supplier_invoices/${id}`), {
        businessId,
        invoiceNumber: input.invoiceNumber,
        poId: po.id,
        poNumber: po.poNumber,
        supplierId: po.supplierId,
        supplierName: po.supplierName,
        invoiceDate: input.invoiceDate,
        dueDate: input.dueDate,
        amount: input.amount,
        amountPaid: 0,
        balance,
        status,
        notes: input.notes || '',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, `businesses/${businessId}/activity_logs/${generateId('log')}`), {
        businessId,
        entityType: 'invoice',
        entityId: id,
        entityLabel: input.invoiceNumber,
        action: 'Recorded supplier invoice',
        details: `Linked to ${po.poNumber}`,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `businesses/${businessId}/supplier_invoices/${id}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Recorded invoice ${input.invoiceNumber}.`);
      return id;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const recordPayment = useCallback(
    async (input: {
      invoiceId: string;
      amount: number;
      paymentDate: string;
      method: PaymentMethod;
      reference?: string;
      notes?: string;
    }) => {
      if (!data) throw new Error('No active workspace.');
      const inv = data.invoices.find((i) => i.id === input.invoiceId);
      if (!inv) throw new Error('Invoice not found.');
      const currentBalance = Math.max(0, Math.round((inv.amount - inv.amountPaid) * 100) / 100);
      if (input.amount > currentBalance + 0.01) {
        throw new Error(`Payment exceeds outstanding balance (${currentBalance.toFixed(2)}).`);
      }

      const businessId = data.business.id;
      const paymentId = generateId('pay');
      const newPaid = Math.round((inv.amountPaid + input.amount) * 100) / 100;
      const { balance, status } = computeInvoiceStatus(inv.amount, newPaid, inv.dueDate);
      const now = new Date().toISOString();

      const payment: Payment = {
        id: paymentId,
        businessId,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        supplierId: inv.supplierId,
        supplierName: inv.supplierName,
        amount: input.amount,
        paymentDate: input.paymentDate,
        method: input.method,
        reference: input.reference || '',
        notes: input.notes || '',
        recordedByUid: actorUid,
        recordedByName: actorName,
        createdAt: now,
      };

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          payments: [payment, ...prev.payments],
          invoices: prev.invoices.map((x) =>
            x.id === inv.id ? { ...x, amountPaid: newPaid, balance, status, updatedAt: now } : x
          ),
          activityLogs: [
            makeLog('payment', paymentId, inv.invoiceNumber, 'Recorded payment entry', `${input.method.replace('_', ' ')} ${input.amount.toFixed(2)}`),
            ...prev.activityLogs,
          ],
        }));
        notify(`Payment entry recorded against ${inv.invoiceNumber}.`);
        return paymentId;
      }

      const batch = writeBatch(db);
      batch.set(doc(db, `businesses/${businessId}/payments/${paymentId}`), {
        businessId,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        supplierId: inv.supplierId,
        supplierName: inv.supplierName,
        amount: input.amount,
        paymentDate: input.paymentDate,
        method: input.method,
        reference: input.reference || '',
        notes: input.notes || '',
        recordedByUid: actorUid,
        recordedByName: actorName,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, `businesses/${businessId}/supplier_invoices/${inv.id}`), {
        amountPaid: newPaid,
        balance,
        status,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, `businesses/${businessId}/activity_logs/${generateId('log')}`), {
        businessId,
        entityType: 'payment',
        entityId: paymentId,
        entityLabel: inv.invoiceNumber,
        action: 'Recorded payment entry',
        details: `${input.amount.toFixed(2)} via ${input.method}`,
        actorUid,
        actorName,
        createdAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}/payments/${paymentId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Payment entry recorded against ${inv.invoiceNumber}.`);
      return paymentId;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  // ---- Documents ----
  const uploadDocument = useCallback(
    async (input: {
      file: File;
      category: DocumentCategory;
      linkedType: DocumentLinkedType;
      linkedId?: string;
      linkedLabel?: string;
    }) => {
      if (!data) throw new Error('No active workspace.');
      if (!ALLOWED_UPLOAD_MIME_TYPES.includes(input.file.type)) {
        throw new Error('Unsupported file type. Upload PDF, PNG, JPG, WebP, CSV, or Excel files.');
      }
      if (input.file.size > MAX_UPLOAD_BYTES) {
        throw new Error('File exceeds the 20 MB maximum upload size.');
      }

      const businessId = data.business.id;
      const docId = generateId('doc');
      const now = new Date().toISOString();
      const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);

      if (mode === 'demo') {
        const blobUrl = URL.createObjectURL(input.file);
        const record: DocumentRecord = {
          id: docId,
          businessId,
          name: input.file.name.slice(0, 180),
          category: input.category,
          mimeType: input.file.type,
          sizeBytes: input.file.size,
          downloadUrl: blobUrl,
          linkedType: input.linkedType,
          linkedId: input.linkedId || '',
          linkedLabel: input.linkedLabel || '',
          uploadedByUid: actorUid,
          uploadedByName: actorName,
          createdAt: now,
        };
        persistDemo((prev) => ({
          ...prev,
          documents: [record, ...prev.documents],
          activityLogs: [makeLog('document', docId, record.name, 'Uploaded document', input.category), ...prev.activityLogs],
        }));
        notify(`Uploaded ${record.name}.`);
        return docId;
      }

      const storagePath = `businesses/${businessId}/documents/${docId}_${safeName}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, input.file, { contentType: input.file.type });
      const downloadUrl = await getDownloadURL(storageRef);

      try {
        await setDoc(doc(db, `businesses/${businessId}/documents/${docId}`), {
          businessId,
          name: input.file.name.slice(0, 180),
          category: input.category,
          mimeType: input.file.type,
          sizeBytes: input.file.size,
          storagePath,
          downloadUrl,
          linkedType: input.linkedType,
          linkedId: input.linkedId || '',
          linkedLabel: input.linkedLabel || '',
          uploadedByUid: actorUid,
          uploadedByName: actorName,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `businesses/${businessId}/documents/${docId}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Uploaded ${input.file.name}.`);
      return docId;
    },
    [actorName, actorUid, data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const deleteDocument = useCallback(
    async (docId: string) => {
      if (!data) return;
      const target = data.documents.find((d) => d.id === docId);
      if (!target) return;
      const businessId = data.business.id;

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          documents: prev.documents.filter((d) => d.id !== docId),
          activityLogs: [makeLog('document', docId, target.name, 'Deleted document', ''), ...prev.activityLogs],
        }));
        notify('Document removed.');
        return;
      }

      if (target.storagePath) {
        try {
          await deleteObject(ref(storage, target.storagePath));
        } catch {
          // ignore if missing
        }
      }
      try {
        await deleteDoc(doc(db, `businesses/${businessId}/documents/${docId}`));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `businesses/${businessId}/documents/${docId}`);
      }
      await loadLiveWorkspace(businessId);
      notify('Document removed.');
    },
    [data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  // ---- Settings & Team ----
  const updateSettings = useCallback(
    async (input: {
      business: Partial<Pick<Business, 'name' | 'industry' | 'email' | 'phone' | 'address' | 'taxId' | 'currency' | 'poPrefix' | 'defaultTaxRate'>>;
      settings: Partial<Pick<BusinessSettings, 'defaultPaymentTerms' | 'poPrefix' | 'grnPrefix' | 'defaultTaxRate' | 'requireApprovalAbove' | 'currency'>>;
    }) => {
      if (!data) return;
      const businessId = data.business.id;
      const now = new Date().toISOString();

      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          business: { ...prev.business, ...input.business, updatedAt: now },
          settings: { ...prev.settings, ...input.settings, updatedAt: now },
          activityLogs: [makeLog('settings', businessId, prev.business.name, 'Updated business settings', ''), ...prev.activityLogs],
        }));
        notify('Business settings saved.');
        return;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'businesses', businessId), { ...input.business, updatedAt: serverTimestamp() });
      batch.update(doc(db, `businesses/${businessId}/business_settings/default`), {
        ...input.settings,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
      }
      await loadLiveWorkspace(businessId);
      notify('Business settings saved.');
    },
    [data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const inviteTeamMember = useCallback(
    async (input: { email: string; displayName: string; role: UserRole }) => {
      if (!data) return;
      const businessId = data.business.id;
      const id = generateId('mem');
      const now = new Date().toISOString();
      const member: TeamMember = {
        id,
        email: input.email.trim(),
        displayName: input.displayName.trim(),
        role: input.role,
        status: 'invited',
        businessId,
        createdAt: now,
      };
      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          members: [...prev.members, member],
          activityLogs: [makeLog('team', id, input.displayName, 'Invited team member', input.role), ...prev.activityLogs],
        }));
        notify(`Invited ${input.displayName}.`);
        return;
      }
      try {
        await setDoc(doc(db, `businesses/${businessId}/members/${id}`), {
          email: member.email,
          displayName: member.displayName,
          role: member.role,
          status: member.status,
          businessId,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `businesses/${businessId}/members/${id}`);
      }
      await loadLiveWorkspace(businessId);
      notify(`Invited ${input.displayName}.`);
    },
    [data, loadLiveWorkspace, makeLog, mode, notify, persistDemo]
  );

  const updateMemberRole = useCallback(
    async (memberId: string, role: UserRole, status: TeamMember['status']) => {
      if (!data) return;
      const businessId = data.business.id;
      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          members: prev.members.map((m) => (m.id === memberId ? { ...m, role, status } : m)),
        }));
        notify('Team member updated.');
        return;
      }
      try {
        await updateDoc(doc(db, `businesses/${businessId}/members/${memberId}`), {
          role,
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}/members/${memberId}`);
      }
      await loadLiveWorkspace(businessId);
      notify('Team member updated.');
    },
    [data, loadLiveWorkspace, mode, notify, persistDemo]
  );

  const removeMember = useCallback(
    async (memberId: string) => {
      if (!data) return;
      const businessId = data.business.id;
      if (mode === 'demo') {
        persistDemo((prev) => ({
          ...prev,
          members: prev.members.filter((m) => m.id !== memberId),
        }));
        notify('Team member removed.');
        return;
      }
      try {
        await deleteDoc(doc(db, `businesses/${businessId}/members/${memberId}`));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `businesses/${businessId}/members/${memberId}`);
      }
      await loadLiveWorkspace(businessId);
      notify('Team member removed.');
    },
    [data, loadLiveWorkspace, mode, notify, persistDemo]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      authReady,
      firebaseUser,
      userProfile,
      mode,
      loadingData,
      data,
      activeRole,
      actorName,
      actorUid,
      toasts,
      notify,
      dismissToast,
      signInWithGoogle,
      logout,
      enterDemoMode,
      exitDemoMode,
      resetDemoData,
      setDemoRole,
      completeOnboarding,
      refreshData,
      saveSupplier,
      archiveSupplier,
      saveProduct,
      adjustStock,
      createPurchaseOrder,
      updatePurchaseOrder,
      transitionPOStatus,
      duplicatePurchaseOrder,
      deleteDraftPO,
      recordGoodsReceipt,
      createInvoice,
      recordPayment,
      uploadDocument,
      deleteDocument,
      updateSettings,
      inviteTeamMember,
      updateMemberRole,
      removeMember,
    }),
    [
      authReady,
      firebaseUser,
      userProfile,
      mode,
      loadingData,
      data,
      activeRole,
      actorName,
      actorUid,
      toasts,
      notify,
      dismissToast,
      signInWithGoogle,
      logout,
      enterDemoMode,
      exitDemoMode,
      resetDemoData,
      setDemoRole,
      completeOnboarding,
      refreshData,
      saveSupplier,
      archiveSupplier,
      saveProduct,
      adjustStock,
      createPurchaseOrder,
      updatePurchaseOrder,
      transitionPOStatus,
      duplicatePurchaseOrder,
      deleteDraftPO,
      recordGoodsReceipt,
      createInvoice,
      recordPayment,
      uploadDocument,
      deleteDocument,
      updateSettings,
      inviteTeamMember,
      updateMemberRole,
      removeMember,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
