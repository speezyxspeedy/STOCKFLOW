import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PackageCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, hasPermission, PO_STATUS_LABELS } from '../lib/calculations';
import { Button, EmptyState, Input, PageHeader, Select, Textarea } from '../components/ui/Primitives';

interface LineDraft {
  poItemId: string;
  receivedNow: number;
  damagedNow: number;
  missingNow: number;
}

export function ReceivingPage() {
  const { data, activeRole, actorName, recordGoodsReceipt, uploadDocument, notify } = useApp();
  const [searchParams] = useSearchParams();
  const preselectedPoId = searchParams.get('poId') || '';

  const receivablePOs = useMemo(() => {
    if (!data) return [];
    return data.purchaseOrders.filter((p) => ['approved', 'sent', 'partially_received'].includes(p.status));
  }, [data]);

  const [selectedPoId, setSelectedPoId] = useState(preselectedPoId);
  const [receivedDate, setReceivedDate] = useState(new Date().toISOString().slice(0, 10));
  const [verifiedBy, setVerifiedBy] = useState(actorName);
  const [notes, setNotes] = useState('');
  const [deliveryFile, setDeliveryFile] = useState<File | null>(null);
  const [draftLines, setDraftLines] = useState<Record<string, LineDraft>>({});
  const [submitting, setSubmitting] = useState(false);

  const canReceive = hasPermission(activeRole, 'receive_goods');

  useEffect(() => {
    if (!selectedPoId && receivablePOs.length > 0) {
      setSelectedPoId(receivablePOs[0].id);
    }
  }, [receivablePOs, selectedPoId]);

  const activePO = data?.purchaseOrders.find((p) => p.id === selectedPoId);
  const activeItems = useMemo(() => {
    if (!data || !activePO) return [];
    return data.purchaseOrderItems.filter((i) => i.poId === activePO.id);
  }, [data, activePO]);

  useEffect(() => {
    const init: Record<string, LineDraft> = {};
    for (const item of activeItems) {
      init[item.id] = { poItemId: item.id, receivedNow: 0, damagedNow: 0, missingNow: 0 };
    }
    setDraftLines(init);
  }, [activeItems]);

  if (!data) return null;

  const handleFillRemaining = () => {
    const next: Record<string, LineDraft> = {};
    for (const item of activeItems) {
      const rem = Math.max(0, item.orderedQty - (item.receivedQty + item.damagedQty + (item.missingQty || 0)));
      next[item.id] = { poItemId: item.id, receivedNow: rem, damagedNow: 0, missingNow: 0 };
    }
    setDraftLines(next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePO) return;
    if (!verifiedBy.trim()) {
      notify('Enter the name of the person verifying this delivery.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const grnId = await recordGoodsReceipt({
        poId: activePO.id,
        receivedDate,
        verifiedBy: verifiedBy.trim(),
        notes: notes.trim(),
        lines: Object.values(draftLines),
      });
      if (deliveryFile) {
        await uploadDocument({
          file: deliveryFile,
          category: 'delivery_receipt',
          linkedType: 'grn',
          linkedId: grnId,
          linkedLabel: activePO.poNumber,
        });
      }
      setNotes('');
      setDeliveryFile(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to record goods receipt.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goods Receiving (GRN)"
        subtitle="Record partial or complete deliveries. Orders are only marked received once all quantities are accounted for."
      />

      {canReceive && receivablePOs.length > 0 && (
        <form onSubmit={handleSubmit} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Log Incoming Shipment</h2>
              <p className="text-xs text-[#64748B]">Stock counts increase only for accepted (received) quantities.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleFillRemaining}>
              Fill Remaining Quantities
            </Button>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Select label="Purchase Order" value={selectedPoId} onChange={(e) => setSelectedPoId(e.target.value)} required>
              {receivablePOs.map((po) => (
                <option key={po.id} value={po.id}>
                  {po.poNumber} — {po.supplierName} ({PO_STATUS_LABELS[po.status]})
                </option>
              ))}
            </Select>
            <Input label="Received Date" type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} required />
            <Input label="Verified By" value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} required />
          </div>

          {activePO && (
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-lg">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="text-left px-4 py-2.5">SKU / Product</th>
                    <th className="text-right px-3 py-2.5">Ordered</th>
                    <th className="text-right px-3 py-2.5">Prev Recv</th>
                    <th className="text-right px-3 py-2.5">Prev Dmg/Miss</th>
                    <th className="text-right px-3 py-2.5">Remaining</th>
                    <th className="text-right px-3 py-2.5 w-24">Received Now</th>
                    <th className="text-right px-3 py-2.5 w-24">Damaged</th>
                    <th className="text-right px-3 py-2.5 w-24">Missing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {activeItems.map((item) => {
                    const prevOther = item.damagedQty + (item.missingQty || 0);
                    const remaining = Math.max(0, item.orderedQty - (item.receivedQty + prevOther));
                    const d = draftLines[item.id] || { poItemId: item.id, receivedNow: 0, damagedNow: 0, missingNow: 0 };
                    const attempt = d.receivedNow + d.damagedNow + d.missingNow;
                    const over = attempt > remaining;
                    return (
                      <tr key={item.id} className={over ? 'bg-[#FEF2F2]' : ''}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#0F172A]">{item.productName}</div>
                          <div className="font-mono text-[#64748B]">{item.sku} · {item.unit}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{item.orderedQty}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#15803D]">{item.receivedQty}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#B45309]">{prevOther}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#0F172A]">{remaining}</td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            disabled={remaining === 0}
                            value={d.receivedNow}
                            onChange={(e) =>
                              setDraftLines((prev) => ({
                                ...prev,
                                [item.id]: { ...d, receivedNow: Math.max(0, Number(e.target.value)) },
                              }))
                            }
                            className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums bg-white disabled:bg-[#F1F5F9]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            disabled={remaining === 0}
                            value={d.damagedNow}
                            onChange={(e) =>
                              setDraftLines((prev) => ({
                                ...prev,
                                [item.id]: { ...d, damagedNow: Math.max(0, Number(e.target.value)) },
                              }))
                            }
                            className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums bg-white disabled:bg-[#F1F5F9]"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            disabled={remaining === 0}
                            value={d.missingNow}
                            onChange={(e) =>
                              setDraftLines((prev) => ({
                                ...prev,
                                [item.id]: { ...d, missingNow: Math.max(0, Number(e.target.value)) },
                              }))
                            }
                            className="w-full px-2 py-1 border border-[#E2E8F0] rounded text-right font-mono tabular-nums bg-white disabled:bg-[#F1F5F9]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <Textarea label="Inspection / Receiving Notes" placeholder="Carrier condition, pallet seal, damage details..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#334155]">Attach Delivery Receipt / Packing Slip (optional)</label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setDeliveryFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#475569] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-[#E2E8F0] file:bg-[#F8FAFC] file:text-xs file:font-medium file:text-[#0F172A] hover:file:bg-[#F1F5F9]"
              />
              {deliveryFile && <p className="text-xs text-[#15803D]">Ready to attach: {deliveryFile.name}</p>}
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
            <Button type="submit" disabled={submitting}>
              <PackageCheck className="w-4 h-4" />
              {submitting ? 'Recording GRN...' : 'Confirm & Record Goods Receipt'}
            </Button>
          </div>
        </form>
      )}

      {receivablePOs.length === 0 && (
        <EmptyState
          title="No open purchase orders awaiting delivery"
          description="Send or approve a purchase order before recording incoming shipments."
          action={
            <Link to="/purchase-orders">
              <Button variant="outline">View Purchase Orders</Button>
            </Link>
          }
        />
      )}

      {/* GRN History */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Goods Received History ({data.goodsReceipts.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="text-left px-5 py-2.5">GRN #</th>
                <th className="text-left px-4 py-2.5">PO #</th>
                <th className="text-left px-4 py-2.5">Supplier</th>
                <th className="text-left px-4 py-2.5">Date</th>
                <th className="text-left px-4 py-2.5">Verified By</th>
                <th className="text-right px-4 py-2.5">Received</th>
                <th className="text-right px-4 py-2.5">Damaged</th>
                <th className="text-right px-5 py-2.5">Missing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.goodsReceipts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-xs text-[#64748B]">
                    No goods receipts recorded yet.
                  </td>
                </tr>
              ) : (
                data.goodsReceipts.map((g) => (
                  <tr key={g.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3 font-mono font-medium text-[#0F172A]">{g.grnNumber}</td>
                    <td className="px-4 py-3 font-mono">
                      <Link to={`/purchase-orders/${g.poId}`} className="text-[#1D4ED8] hover:underline">
                        {g.poNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{g.supplierName}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[#475569]">{formatDate(g.receivedDate)}</td>
                    <td className="px-4 py-3 text-xs text-[#475569]">{g.verifiedBy}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#15803D]">{g.totalReceivedQty ?? 0}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#B45309]">{g.totalDamagedQty ?? 0}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-[#B91C1C]">{g.totalMissingQty ?? 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
