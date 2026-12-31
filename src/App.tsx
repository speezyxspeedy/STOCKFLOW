import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ui/Primitives';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { LoginPage, OnboardingPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { SupplierProfilePage, SuppliersListPage } from './pages/SuppliersPages';
import {
  CreatePurchaseOrderPage,
  PurchaseOrderDetailPage,
  PurchaseOrdersListPage,
} from './pages/PurchaseOrdersPages';
import { ReceivingPage } from './pages/ReceivingPage';
import { InvoicesPage, PaymentsPage } from './pages/FinancePages';
import { InventoryPage } from './pages/InventoryPage';
import { DocumentsPage, PerformancePage, ReportsPage } from './pages/IntelligencePages';
import { SettingsPage, TeamPage } from './pages/WorkspacePages';

function ProtectedWorkspace({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, userProfile, mode, data, loadingData } = useApp();

  if (!authReady || loadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Loading STOCKFLOW workspace...
      </div>
    );
  }

  if (mode === 'demo' && data) {
    return <AppShell>{children}</AppShell>;
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!userProfile?.businessId) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Loading business records...
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}

function RequireAuthOnly({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser } = useApp();
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Checking session...
      </div>
    );
  }
  if (!firebaseUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/onboarding"
              element={
                <RequireAuthOnly>
                  <OnboardingPage />
                </RequireAuthOnly>
              }
            />

            <Route path="/dashboard" element={<ProtectedWorkspace><DashboardPage /></ProtectedWorkspace>} />
            <Route path="/suppliers" element={<ProtectedWorkspace><SuppliersListPage /></ProtectedWorkspace>} />
            <Route path="/suppliers/:id" element={<ProtectedWorkspace><SupplierProfilePage /></ProtectedWorkspace>} />
            <Route path="/purchase-orders" element={<ProtectedWorkspace><PurchaseOrdersListPage /></ProtectedWorkspace>} />
            <Route path="/purchase-orders/new" element={<ProtectedWorkspace><CreatePurchaseOrderPage /></ProtectedWorkspace>} />
            <Route path="/purchase-orders/:id" element={<ProtectedWorkspace><PurchaseOrderDetailPage /></ProtectedWorkspace>} />
            <Route path="/receiving" element={<ProtectedWorkspace><ReceivingPage /></ProtectedWorkspace>} />
            <Route path="/invoices" element={<ProtectedWorkspace><InvoicesPage /></ProtectedWorkspace>} />
            <Route path="/payments" element={<ProtectedWorkspace><PaymentsPage /></ProtectedWorkspace>} />
            <Route path="/inventory" element={<ProtectedWorkspace><InventoryPage /></ProtectedWorkspace>} />
            <Route path="/performance" element={<ProtectedWorkspace><PerformancePage /></ProtectedWorkspace>} />
            <Route path="/documents" element={<ProtectedWorkspace><DocumentsPage /></ProtectedWorkspace>} />
            <Route path="/reports" element={<ProtectedWorkspace><ReportsPage /></ProtectedWorkspace>} />
            <Route path="/settings" element={<ProtectedWorkspace><SettingsPage /></ProtectedWorkspace>} />
            <Route path="/team" element={<ProtectedWorkspace><TeamPage /></ProtectedWorkspace>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
