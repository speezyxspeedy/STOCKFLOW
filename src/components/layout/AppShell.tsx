import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeInvoiceStatus, isPODelayed, ROLE_LABELS } from '../../lib/calculations';
import { UserRole } from '../../types';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Procurement',
    items: [
      { to: '/suppliers', label: 'Suppliers', icon: Building2 },
      { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
      { to: '/receiving', label: 'Goods Receiving', icon: PackageCheck },
      { to: '/inventory', label: 'Inventory & Reorder', icon: Boxes },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', label: 'Supplier Invoices', icon: FileSpreadsheet },
      { to: '/payments', label: 'Payment Ledger', icon: CreditCard },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/performance', label: 'Supplier Scorecards', icon: TrendingUp },
      { to: '/documents', label: 'Document Vault', icon: FolderOpen },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { to: '/team', label: 'Team & Roles', icon: Users },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data, mode, activeRole, actorName, setDemoRole, exitDemoMode, logout, toasts, dismissToast } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const notifications = useMemo(() => {
    if (!data) return [];
    const items: Array<{ id: string; title: string; detail: string; to: string; tone: string }> = [];
    for (const po of data.purchaseOrders) {
      if (isPODelayed(po)) {
        items.push({
          id: `delay-${po.id}`,
          title: `Delayed PO: ${po.poNumber}`,
          detail: `${po.supplierName} expected ${po.expectedDeliveryDate}`,
          to: `/purchase-orders/${po.id}`,
          tone: 'text-[#B91C1C]',
        });
      }
    }
    for (const inv of data.invoices) {
      const { status, balance } = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
      if (status === 'overdue' && balance > 0) {
        items.push({
          id: `ovd-${inv.id}`,
          title: `Overdue invoice: ${inv.invoiceNumber}`,
          detail: `Due ${inv.dueDate} · ${inv.supplierName}`,
          to: '/invoices',
          tone: 'text-[#B91C1C]',
        });
      }
    }
    const lowStock = data.products.filter((p) => p.currentStock < p.minStockThreshold);
    if (lowStock.length > 0) {
      items.push({
        id: 'low-stock',
        title: `${lowStock.length} SKUs below threshold`,
        detail: `Reorder suggested for ${lowStock[0].sku}${lowStock.length > 1 ? ' and more' : ''}`,
        to: '/inventory',
        tone: 'text-[#B45309]',
      });
    }
    return items;
  }, [data]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!data || q.length < 1) return [];
    const out: Array<{ label: string; sub: string; to: string; type: string }> = [];
    data.suppliers
      .filter((s) => s.companyName.toLowerCase().includes(q) || s.name.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((s) => out.push({ label: s.companyName, sub: s.paymentTerms, to: `/suppliers/${s.id}`, type: 'Supplier' }));
    data.purchaseOrders
      .filter((p) => p.poNumber.toLowerCase().includes(q) || p.supplierName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((p) => out.push({ label: p.poNumber, sub: p.supplierName, to: `/purchase-orders/${p.id}`, type: 'PO' }));
    data.products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((p) => out.push({ label: p.name, sub: p.sku, to: '/inventory', type: 'SKU' }));
    data.invoices
      .filter((i) => i.invoiceNumber.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((i) => out.push({ label: i.invoiceNumber, sub: i.supplierName || '', to: '/invoices', type: 'Invoice' }));
    return out;
  }, [data, searchQuery]);

  const pageCrumb = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith('/suppliers/')) return 'Suppliers / Profile';
    if (p.startsWith('/purchase-orders/new')) return 'Purchase Orders / New';
    if (p.startsWith('/purchase-orders/')) return 'Purchase Orders / Detail';
    const flat = NAV_GROUPS.flatMap((g) => g.items);
    return flat.find((i) => i.to === p)?.label || 'Workspace';
  }, [location.pathname]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      <div className={`flex items-center h-16 px-4 border-b border-[#E2E8F0] ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <Link to="/dashboard" className="flex items-center gap-2 font-display font-bold tracking-tight text-[#0F172A] text-base whitespace-nowrap shrink-0">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="6" fill="#0F172A" />
            <path d="M6 15.5L10.5 11L13.5 14L18 8.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {!collapsed && <span>STOCKFLOW</span>}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-md text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-[#64748B] hover:bg-[#F1F5F9]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[11px] font-medium text-[#64748B]">{group.label}</div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                        collapsed ? 'justify-center' : ''
                      } ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="px-4 py-3 border-t border-[#E2E8F0] text-xs text-[#64748B]">
          <div className="font-medium text-[#0F172A] truncate">{data?.business.name}</div>
          <div className="mt-0.5">{mode === 'demo' ? 'Isolated Demo Workspace' : data?.business.currency}</div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-[width] duration-200 ${collapsed ? 'w-[68px]' : 'w-[244px]'}`}>
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#0F172A]/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {mode === 'demo' && (
          <div className="bg-[#0F172A] text-white px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex items-center gap-2">
              <span className="font-medium">Demo mode: Northstar Hardware Supplies</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="text-slate-300">Changes stay isolated in your browser.</span>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-slate-300">
                <span>Role:</span>
                <select
                  value={activeRole}
                  onChange={(e) => setDemoRole(e.target.value as UserRole)}
                  className="bg-slate-800 border border-slate-700 text-white rounded px-2 py-0.5 text-xs focus:outline-none"
                >
                  <option value="owner">Business Owner</option>
                  <option value="purchase_manager">Purchase Manager</option>
                  <option value="accountant">Accountant</option>
                  <option value="staff">Staff</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  exitDemoMode();
                  navigate('/login');
                }}
                className="text-white underline hover:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Exit demo
              </button>
            </div>
          </div>
        )}

        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-md text-[#475569] hover:bg-[#F1F5F9]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#475569] truncate whitespace-nowrap">{pageCrumb}</div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div ref={searchRef} className="relative hidden sm:block w-64 md:w-72">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search PO, supplier, SKU..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
              />
              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white border border-[#E2E8F0] rounded-xl shadow-lg overflow-hidden z-40">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#64748B]">No matching records found.</div>
                  ) : (
                    searchResults.map((r, i) => (
                      <button
                        key={`${r.type}-${r.label}-${i}`}
                        type="button"
                        onClick={() => {
                          navigate(r.to);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F8FAFC] flex items-center justify-between gap-3 border-b last:border-b-0 border-[#F1F5F9] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#0F172A] truncate">{r.label}</div>
                          <div className="text-[11px] text-[#64748B] truncate">{r.sub}</div>
                        </div>
                        <span className="text-[11px] text-[#64748B] shrink-0">{r.type}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-lg text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F172A]">Action Alerts ({notifications.length})</span>
                    <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#64748B] cursor-pointer">
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9]">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#64748B]">All deliveries, invoices, and stock levels look clear.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            navigate(n.to);
                            setNotifOpen(false);
                          }}
                          className="w-full px-4 py-3 text-left hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          <div className={`text-xs font-medium ${n.tone}`}>{n.title}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{n.detail}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-[#F1F5F9] cursor-pointer"
              >
                <span className="w-7 h-7 rounded-md bg-[#0F172A] text-white text-xs font-semibold flex items-center justify-center">
                  {actorName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-medium text-[#0F172A] max-w-[120px] truncate">{actorName}</span>
                  <span className="block text-[11px] text-[#64748B]">{ROLE_LABELS[activeRole]}</span>
                </span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white border border-[#E2E8F0] rounded-xl shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/settings');
                      setProfileOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-xs text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Business Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/team');
                      setProfileOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left text-xs text-[#334155] hover:bg-[#F8FAFC] flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Team & Permissions
                  </button>
                  <div className="my-1 border-t border-[#F1F5F9]" />
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'demo') {
                        exitDemoMode();
                        navigate('/');
                      } else {
                        logout().then(() => navigate('/'));
                      }
                    }}
                    className="w-full px-4 py-2 text-left text-xs text-[#DC2626] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {mode === 'demo' ? 'Exit Demo' : 'Sign Out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {/* Toast stack */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between gap-4 px-4 py-3 rounded-lg border text-sm shadow-lg bg-white max-w-sm ${
              t.tone === 'error'
                ? 'border-[#FECACA] text-[#991B1B]'
                : t.tone === 'info'
                ? 'border-[#BFDBFE] text-[#1E3A8A]'
                : 'border-[#BBF7D0] text-[#166534]'
            }`}
          >
            <span>{t.title}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Dismiss notification">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
