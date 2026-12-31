import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, ArrowUpRight, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  computeDaysDelay,
  computeInvoiceStatus,
  computeSupplierMetrics,
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  formatDateTime,
  hasPermission,
  isPODelayed,
  PO_STATUS_LABELS,
  PO_STATUS_TONES,
} from '../lib/calculations';
import { Button, PageHeader } from '../components/ui/Primitives';

const STATUS_COLORS: Record<string, string> = {
  draft: '#94A3B8',
  pending_approval: '#D97706',
  approved: '#3B82F6',
  sent: '#1D4ED8',
  partially_received: '#F59E0B',
  received: '#16A34A',
  closed: '#475569',
  cancelled: '#DC2626',
};

export function DashboardPage() {
  const { data, activeRole } = useApp();

  const metrics = useMemo(() => {
    if (!data) return null;
    const currency = data.business.currency;
    const validPOs = data.purchaseOrders.filter((p) => p.status !== 'cancelled');
    const totalPurchaseValue = validPOs.reduce((s, p) => s + p.grandTotal, 0);
    const pendingPOs = data.purchaseOrders.filter((p) =>
      ['draft', 'pending_approval', 'approved'].includes(p.status)
    );
    const awaitingDeliveryPOs = data.purchaseOrders.filter((p) =>
      ['sent', 'partially_received'].includes(p.status)
    );
    const outstandingPayments = data.invoices.reduce((sum, inv) => {
      const { balance } = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
      return sum + balance;
    }, 0);
    const overdueCount = data.invoices.filter((inv) => {
      const { status, balance } = computeInvoiceStatus(inv.amount, inv.amountPaid, inv.dueDate);
      return status === 'overdue' && balance > 0;
    }).length;

    const delayedPOs = data.purchaseOrders
      .filter((p) => isPODelayed(p))
      .map((p) => ({ ...p, daysLate: computeDaysDelay(p) }))
      .sort((a, b) => b.daysLate - a.daysLate);

    // Monthly procurement trend (last 6 months dynamically)
    const monthBuckets = new Map<string, { label: string; spend: number; orders: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      monthBuckets.set(key, { label, spend: 0, orders: 0 });
    }
    for (const po of validPOs) {
      const key = po.orderDate.slice(0, 7);
      const bucket = monthBuckets.get(key);
      if (bucket) {
        bucket.spend = Math.round((bucket.spend + po.grandTotal) * 100) / 100;
        bucket.orders += 1;
      }
    }
    const monthlyTrend = Array.from(monthBuckets.values());

    // Status distribution
    const statusMap = new Map<string, number>();
    for (const po of data.purchaseOrders) {
      statusMap.set(po.status, (statusMap.get(po.status) || 0) + 1);
    }
    const statusDistribution = Array.from(statusMap.entries()).map(([status, value]) => ({
      status,
      name: PO_STATUS_LABELS[status as keyof typeof PO_STATUS_LABELS] || status,
      value,
      color: STATUS_COLORS[status] || '#64748B',
    }));

    // Top suppliers by actual PO spend
    const topSuppliers = data.suppliers
      .map((sup) => computeSupplierMetrics(sup, data.purchaseOrders, data.invoices))
      .filter((m) => m.totalPurchaseValue > 0)
      .sort((a, b) => b.totalPurchaseValue - a.totalPurchaseValue)
      .slice(0, 5);

    const lowStockCount = data.products.filter((p) => p.currentStock < p.minStockThreshold).length;

    return {
      currency,
      totalPurchaseValue,
      totalPOCount: validPOs.length,
      pendingCount: pendingPOs.length,
      awaitingCount: awaitingDeliveryPOs.length,
      outstandingPayments,
      overdueCount,
      delayedPOs,
      monthlyTrend,
      statusDistribution,
      topSuppliers,
      lowStockCount,
      recentActivity: data.activityLogs.slice(0, 6),
    };
  }, [data]);

  if (!data || !metrics) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Procurement Dashboard"
        subtitle={`${data.business.name} · Live summary computed from active workspace records`}
        actions={
          <>
            {hasPermission(activeRole, 'manage_pos') && (
              <Link to="/purchase-orders/new">
                <Button>
                  <Plus className="w-4 h-4" />
                  New Purchase Order
                </Button>
              </Link>
            )}
            <Link to="/receiving">
              <Button variant="outline">Record Delivery</Button>
            </Link>
          </>
        }
      />

      {/* Primary KPI Strip */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64748B]">Total Purchase Value</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
            {formatCurrency(metrics.totalPurchaseValue, metrics.currency)}
          </div>
          <div className="text-xs text-[#64748B] mt-1.5 tabular-nums">
            {metrics.totalPOCount} active &amp; completed orders
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64748B]">Pending Purchase Orders</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
            {metrics.pendingCount}
          </div>
          <div className="text-xs text-[#64748B] mt-1.5">
            Draft, pending approval, or approved
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64748B]">Orders Awaiting Delivery</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
            {metrics.awaitingCount}
          </div>
          <div className={`text-xs mt-1.5 tabular-nums ${metrics.delayedPOs.length > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'}`}>
            {metrics.delayedPOs.length > 0
              ? `${metrics.delayedPOs.length} past expected date`
              : 'All open orders on schedule'}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64748B]">Outstanding Payments</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 font-mono tabular-nums">
            {formatCurrency(metrics.outstandingPayments, metrics.currency)}
          </div>
          <div className={`text-xs mt-1.5 tabular-nums ${metrics.overdueCount > 0 ? 'text-[#B91C1C]' : 'text-[#64748B]'}`}>
            {metrics.overdueCount > 0 ? `${metrics.overdueCount} overdue invoices` : 'No overdue invoices'}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Monthly Procurement Trend</h2>
              <p className="text-xs text-[#64748B]">Purchase order volume over the past 6 months</p>
            </div>
            <Link to="/reports" className="text-xs font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-1">
              Full report
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlyTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCompactCurrency(Number(v), metrics.currency)}
                />
                <Tooltip
                  formatter={(v) => [formatCurrency(Number(v), metrics.currency), 'PO Spend']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="spend" fill="#1D4ED8" radius={[5, 5, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-[#0F172A]">Purchase Status Distribution</h2>
          <p className="text-xs text-[#64748B] mb-2">Breakdown across {data.purchaseOrders.length} total POs</p>
          {metrics.statusDistribution.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#64748B]">
              Create a purchase order to see status distribution.
            </div>
          ) : (
            <>
              <div className="h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={metrics.statusDistribution}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {metrics.statusDistribution.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2 text-xs">
                {metrics.statusDistribution.map((entry) => (
                  <div key={entry.status} className="flex items-center justify-between gap-2">
                    <span className="text-[#475569] truncate flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: entry.color }} />
                      {entry.name}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-[#0F172A]">{entry.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delayed Deliveries Alert Strip */}
      {metrics.delayedPOs.length > 0 && (
        <div className="bg-white border border-[#FECACA] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#991B1B]">
              <AlertCircle className="w-4 h-4" />
              Delayed Deliveries ({metrics.delayedPOs.length})
            </div>
            <Link to="/receiving" className="text-xs font-medium text-[#991B1B] hover:underline">
              Open Receiving
            </Link>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {metrics.delayedPOs.map((po) => (
              <div key={po.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <Link to={`/purchase-orders/${po.id}`} className="font-mono font-medium text-[#0F172A] hover:text-[#1D4ED8]">
                    {po.poNumber}
                  </Link>
                  <span className="text-[#64748B] mx-2">·</span>
                  <span className="text-[#475569]">{po.supplierName}</span>
                </div>
                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <span className="text-[#64748B]">Expected {formatDate(po.expectedDeliveryDate)}</span>
                  <span className="font-medium text-[#B91C1C]">{po.daysLate} days overdue</span>
                  <span className={PO_STATUS_TONES[po.status]}>{PO_STATUS_LABELS[po.status]}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Row: Top Suppliers + Recent Activity */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Top Suppliers by Spend</h2>
              <p className="text-xs text-[#64748B]">Calculated from recorded non-cancelled purchase orders</p>
            </div>
            <Link to="/performance" className="text-xs font-medium text-[#1D4ED8] hover:underline">
              Scorecards
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                  <th className="text-left px-5 py-2.5">Supplier</th>
                  <th className="text-right px-4 py-2.5">Orders</th>
                  <th className="text-right px-4 py-2.5">On-Time</th>
                  <th className="text-right px-4 py-2.5">Pending Balance</th>
                  <th className="text-right px-5 py-2.5">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {metrics.topSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#64748B]">
                      No supplier spend recorded yet.
                    </td>
                  </tr>
                ) : (
                  metrics.topSuppliers.map((s) => (
                    <tr key={s.supplierId} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 font-medium text-[#0F172A]">
                        <Link to={`/suppliers/${s.supplierId}`} className="hover:text-[#1D4ED8]">
                          {s.supplierName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">{s.totalOrders}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                        {s.onTimeDeliveries + s.delayedDeliveries > 0 ? `${s.onTimeRate}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                        {formatCurrency(s.pendingPayments, metrics.currency)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {formatCurrency(s.totalPurchaseValue, metrics.currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Recent Purchase Activity</h2>
              <p className="text-xs text-[#64748B]">Latest workspace audit entries</p>
            </div>
            {metrics.lowStockCount > 0 && (
              <Link to="/inventory" className="text-xs font-medium text-[#B45309] hover:underline">
                {metrics.lowStockCount} reorder alerts
              </Link>
            )}
          </div>
          <div className="divide-y divide-[#F1F5F9] flex-1">
            {metrics.recentActivity.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-[#64748B]">No recent activity recorded yet.</div>
            ) : (
              metrics.recentActivity.map((log) => (
                <div key={log.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs font-medium text-[#0F172A]">
                      {log.action}
                      {log.entityLabel ? <span className="font-mono text-[#1D4ED8] ml-1.5">{log.entityLabel}</span> : null}
                    </div>
                  </div>
                  {log.details && <div className="text-xs text-[#475569] mt-0.5">{log.details}</div>}
                  <div className="text-[11px] text-[#64748B] mt-1">
                    {log.actorName || 'Team Member'} <span aria-hidden="true">·</span> {formatDateTime(log.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
