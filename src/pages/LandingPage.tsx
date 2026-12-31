import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, FileCheck2, PackageCheck, ReceiptText, ShieldCheck, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';

const ROLE_VIEWS = [
  {
    key: 'owner',
    label: 'Business Owner',
    summary: 'Oversee purchasing spend, approve high-value orders, review supplier delivery reliability, and manage team access.',
    items: ['Full procurement & financial dashboard', 'Approve or cancel purchase orders', 'Team roles and business settings'],
  },
  {
    key: 'purchase_manager',
    label: 'Purchase Manager',
    summary: 'Source suppliers, convert low-stock reorder alerts into POs, track open deliveries, and handle partial shipments.',
    items: ['Supplier directory & quotation attachments', 'Multi-line PO builder with tax & discount math', 'Delayed order alerts & performance trends'],
  },
  {
    key: 'accountant',
    label: 'Accountant',
    summary: 'Match supplier invoices to purchase orders, record partial or full payment entries, and track overdue balances.',
    items: ['Linked invoice-to-PO ledger', 'Partial & multi-installment payment history', 'CSV exports for reconciliation'],
  },
  {
    key: 'staff',
    label: 'Staff',
    summary: 'Verify incoming crates at the dock, record damaged or missing quantities, and keep stock counts accurate.',
    items: ['Goods Received Note (GRN) checklist', 'Damaged & missing unit capture', 'Automatic stock movement logging'],
  },
];

export function LandingPage() {
  const { enterDemoMode, data, mode } = useApp();
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState('owner');
  const activeRoleInfo = ROLE_VIEWS.find((r) => r.key === selectedRole) || ROLE_VIEWS[0];

  const handleLaunchDemo = () => {
    enterDemoMode();
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0F172A]">
      {/* Exact 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="font-display font-bold text-lg tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            STOCKFLOW
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a href="#workflow" className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#modules" className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#roles" className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Roles
            </a>
            <a href="#security" className="hover:text-[#0F172A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>

          <div className="shrink-0">
            <Link
              to={mode !== 'none' && data ? '/dashboard' : '/login'}
              className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {mode !== 'none' && data ? 'Open Workspace' : 'Sign In'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#1D4ED8] mb-3">
              Procurement &amp; Supplier Operations
            </p>
            <h1 className="font-display font-bold tracking-tight text-[#0F172A] text-[clamp(2.25rem,4vw,3.4rem)] leading-[1.08] max-w-xl">
              Control every purchase order, delivery, and supplier balance.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-[#475569] max-w-lg">
              STOCKFLOW replaces scattered spreadsheets and email threads with one structured purchasing workspace built for hardware wholesalers, distributors, retailers, and small manufacturers.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Northstar Demo
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/register"
                className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Create Business Account
              </Link>
            </div>
            <p className="mt-5 text-xs text-[#64748B]">
              Includes sample company · 8 suppliers · 25 SKUs · 12 purchase orders with partial receiving
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#E2E8F0]">
              <img
                src="/src/assets/images/hero_warehouse_ops_1798735614302.jpg"
                alt="Modern industrial hardware distribution warehouse with organized steel shelving"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/15 to-transparent flex items-end p-6">
                <div className="text-white">
                  <div className="text-xs text-slate-200">From requisition to reconciled ledger</div>
                  <div className="text-base font-semibold mt-0.5">Every quantity, delivery date, and payment entry stays traceable.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow Strip */}
      <section id="workflow" className="max-w-[1200px] mx-auto px-6 py-16 border-b border-[#E2E8F0]">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            One linear purchasing lifecycle
          </h2>
          <p className="mt-2 text-[15px] text-[#475569]">
            Move orders through explicit stages with strict quantity accounting and full audit history.
          </p>
        </div>
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { num: '01.', title: 'Create & Approve PO', desc: 'Draft multi-item purchase orders with automatic tax, discount, and total calculations. Route through approval before dispatch.' },
            { num: '02.', title: 'Receive Goods (GRN)', desc: 'Log partial deliveries across multiple shipments. Track received, damaged, and missing units without over-receiving.' },
            { num: '03.', title: 'Track Stock Movements', desc: 'Inventory only updates when a confirmed Goods Received Note is verified, keeping every SKU adjustment auditable.' },
            { num: '04.', title: 'Reconcile Invoices', desc: 'Link supplier invoices to POs, record multiple payment installments, and monitor overdue balances in one ledger.' },
          ].map((step) => (
            <div key={step.num} className="pt-5 border-t border-[#E2E8F0]">
              <div className="text-xs font-mono text-[#1D4ED8] font-medium mb-2">{step.num}</div>
              <h3 className="text-base font-semibold text-[#0F172A]">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Modules Showcase (Asymmetric Bento with Photography) */}
      <section id="modules" className="max-w-[1200px] mx-auto px-6 py-16 border-b border-[#E2E8F0]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Built for daily procurement teams
            </h2>
            <p className="mt-2 text-[15px] text-[#475569]">
              Every metric, alert, and supplier scorecard is computed strictly from your recorded orders, receipts, and invoices.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLaunchDemo}
            className="text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            Inspect live demo modules
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#E2E8F0] overflow-hidden">
              <img
                src="/src/assets/images/feature_procurement_desk_1798735616237.jpg"
                alt="Procurement desk with stainless hardware samples and order manifests"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1">
              <h3 className="text-lg font-semibold text-[#0F172A]">Purchase Orders &amp; Printable PDFs</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Auto-numbered POs with SKU lookup, line-item tax and discount math, draft editing, one-click duplication, activity timelines, and downloadable supplier-ready PDFs.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-[#E2E8F0] overflow-hidden">
              <img
                src="/src/assets/images/feature_receiving_dock_1798735615104.jpg"
                alt="Warehouse receiving specialist verifying hardware crates with checklist"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex-1">
              <h3 className="text-lg font-semibold text-[#0F172A]">Partial Goods Receiving (GRN)</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Capture multiple shipments against one PO. Separate accepted, damaged, and missing quantities before stock levels ever update.
              </p>
            </div>
          </div>

          <div className="lg:col-span-4 border border-[#E2E8F0] rounded-xl p-6 bg-white">
            <ReceiptText className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-semibold text-[#0F172A]">Invoice &amp; Payment Ledger</h3>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Bookkeeping records for supplier invoices, installment payments, transaction references, and automatic overdue detection.
            </p>
          </div>
          <div className="lg:col-span-4 border border-[#E2E8F0] rounded-xl p-6 bg-white">
            <TrendingUp className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-semibold text-[#0F172A]">Data-Driven Supplier Scorecards</h3>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Real on-time delivery rates, average delay days, completion ratios, and historical SKU price comparisons—zero synthetic ratings.
            </p>
          </div>
          <div className="lg:col-span-4 border border-[#E2E8F0] rounded-xl p-6 bg-white">
            <PackageCheck className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h3 className="text-base font-semibold text-[#0F172A]">Reorder Intelligence &amp; Vault</h3>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Automatic low-stock alerts convert directly into draft POs, while quotations, BOLs, and invoices stay organized in the Document Vault.
            </p>
          </div>
        </div>
      </section>

      {/* Role-Based Access Tabs */}
      <section id="roles" className="max-w-[1200px] mx-auto px-6 py-16 border-b border-[#E2E8F0]">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
              Designed around real team roles
            </h2>
            <p className="mt-3 text-[15px] text-[#475569] leading-relaxed">
              Assign granular permissions so warehouse staff can verify deliveries, accountants can record payments, and owners retain approval control.
            </p>
            <div className="mt-6 flex flex-wrap gap-1.5 bg-[#F1F5F9] p-1 rounded-lg">
              {ROLE_VIEWS.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setSelectedRole(r.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedRole === r.key
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-7">
            <div className="text-xs font-medium text-[#1D4ED8]">{activeRoleInfo.label}</div>
            <p className="mt-2 text-base font-medium text-[#0F172A] leading-relaxed">{activeRoleInfo.summary}</p>
            <ul className="mt-5 space-y-2.5">
              {activeRoleInfo.items.map((it) => (
                <li key={it} className="flex items-start gap-2.5 text-sm text-[#334155]">
                  <Check className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Security & Tenant Isolation */}
      <section id="security" className="max-w-[1200px] mx-auto px-6 py-16">
        <div className="grid md:grid-cols-2 gap-10 items-center bg-[#0F172A] text-white rounded-2xl p-8 lg:p-12">
          <div>
            <div className="inline-flex items-center gap-2 text-xs text-slate-300 mb-3">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              Multi-Tenant Isolation
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Your business records stay strictly separated.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Every supplier, purchase order, invoice, payment, and uploaded document is scoped to its business ID and protected by verified Cloud Firestore security rules and role checks. Demo mode runs completely isolated in your browser without touching customer data.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 md:justify-end">
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium bg-white text-[#0F172A] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              Try Demo Workspace
            </button>
            <Link
              to="/register"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium border border-slate-600 text-white hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Start Your Business
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="font-display font-bold text-[#0F172A] text-sm">STOCKFLOW</div>
          <div>Smart Procurement &amp; Supplier Management Platform</div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-[#0F172A]">Sign In</Link>
            <Link to="/register" className="hover:text-[#0F172A]">Register</Link>
            <button type="button" onClick={handleLaunchDemo} className="hover:text-[#0F172A] cursor-pointer">
              Demo
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
