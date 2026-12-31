import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { hasPermission, ROLE_LABELS } from '../lib/calculations';
import { CurrencyCode, UserRole } from '../types';
import { Button, ConfirmDialog, Input, Modal, PageHeader, Select, Textarea } from '../components/ui/Primitives';

export function SettingsPage() {
  const { data, mode, activeRole, updateSettings, resetDemoData, notify } = useApp();
  const canEdit = hasPermission(activeRole, 'manage_settings');
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const [form, setForm] = useState({
    name: data?.business.name || '',
    industry: data?.business.industry || '',
    email: data?.business.email || '',
    phone: data?.business.phone || '',
    address: data?.business.address || '',
    taxId: data?.business.taxId || '',
    currency: (data?.business.currency || 'USD') as CurrencyCode,
    poPrefix: data?.settings.poPrefix || 'PO',
    grnPrefix: data?.settings.grnPrefix || 'GRN',
    defaultTaxRate: data?.settings.defaultTaxRate ?? 8,
    defaultPaymentTerms: data?.settings.defaultPaymentTerms || 'Net 30',
    requireApprovalAbove: data?.settings.requireApprovalAbove ?? 5000,
  });

  if (!data) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        business: {
          name: form.name,
          industry: form.industry,
          email: form.email,
          phone: form.phone,
          address: form.address,
          taxId: form.taxId,
          currency: form.currency,
          poPrefix: form.poPrefix.toUpperCase(),
          defaultTaxRate: Number(form.defaultTaxRate),
        },
        settings: {
          currency: form.currency,
          poPrefix: form.poPrefix.toUpperCase(),
          grnPrefix: form.grnPrefix.toUpperCase(),
          defaultTaxRate: Number(form.defaultTaxRate),
          defaultPaymentTerms: form.defaultPaymentTerms,
          requireApprovalAbove: Number(form.requireApprovalAbove),
        },
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Business Settings"
        subtitle="Configure company details, currency, numbering prefixes, and approval thresholds."
        actions={
          mode === 'demo' ? (
            <Button variant="outline" onClick={() => setResetOpen(true)}>
              <RotateCcw className="w-4 h-4" />
              Reset Demo Data
            </Button>
          ) : null
        }
      />

      <form onSubmit={handleSave} className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Input label="Business Name" required disabled={!canEdit} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Industry" disabled={!canEdit} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Input label="Email" type="email" disabled={!canEdit} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Phone" disabled={!canEdit} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <Textarea label="Address" disabled={!canEdit} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <div className="grid sm:grid-cols-3 gap-4">
          <Input label="GSTIN / Tax ID" disabled={!canEdit} value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} />
          <Select label="Currency" disabled={!canEdit} value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="INR">INR (₹)</option>
            <option value="CAD">CAD ($)</option>
            <option value="AUD">AUD ($)</option>
          </Select>
          <Select label="Default Terms" disabled={!canEdit} value={form.defaultPaymentTerms} onChange={(e) => setForm({ ...form, defaultPaymentTerms: e.target.value })}>
            <option value="Due on Receipt">Due on Receipt</option>
            <option value="Net 15">Net 15</option>
            <option value="Net 30">Net 30</option>
            <option value="Net 45">Net 45</option>
            <option value="Net 60">Net 60</option>
          </Select>
        </div>
        <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-[#E2E8F0]">
          <Input label="PO Prefix" disabled={!canEdit} value={form.poPrefix} onChange={(e) => setForm({ ...form, poPrefix: e.target.value.toUpperCase() })} />
          <Input label="GRN Prefix" disabled={!canEdit} value={form.grnPrefix} onChange={(e) => setForm({ ...form, grnPrefix: e.target.value.toUpperCase() })} />
          <Input label="Default Tax Rate (%)" type="number" step="0.1" disabled={!canEdit} value={form.defaultTaxRate} onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })} />
        </div>
        <Input
          label="Require Owner Approval Above"
          type="number"
          min="0"
          disabled={!canEdit}
          value={form.requireApprovalAbove}
          onChange={(e) => setForm({ ...form, requireApprovalAbove: Number(e.target.value) })}
        />

        {canEdit ? (
          <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Settings'}</Button>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">Only Business Owners can modify workspace settings.</p>
        )}
      </form>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
        }}
        title="Reset Northstar demo data?"
        message="This restores the initial 8 suppliers, 25 products, 12 purchase orders, invoices, and payment entries. Real Firestore accounts are unaffected."
        confirmLabel="Reset Demo"
      />
    </div>
  );
}

export function TeamPage() {
  const { data, activeRole, actorUid, inviteTeamMember, updateMemberRole, removeMember, notify } = useApp();
  const canManage = hasPermission(activeRole, 'manage_team');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [form, setForm] = useState({ displayName: '', email: '', role: 'purchase_manager' as UserRole });

  if (!data) return null;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await inviteTeamMember(form);
      setInviteOpen(false);
      setForm({ displayName: '', email: '', role: 'purchase_manager' });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to invite member.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & Permissions"
        subtitle="Manage role-based access for owners, purchase managers, accountants, and receiving staff."
        actions={
          canManage ? (
            <Button onClick={() => setInviteOpen(true)}>
              <Plus className="w-4 h-4" />
              Invite Member
            </Button>
          ) : null
        }
      />

      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="text-left px-5 py-3">Member</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.members.map((m) => (
                <tr key={m.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3 font-medium text-[#0F172A]">{m.displayName}</td>
                  <td className="px-4 py-3 text-xs text-[#475569]">{m.email}</td>
                  <td className="px-4 py-3 text-xs">
                    {canManage && m.id !== actorUid ? (
                      <select
                        value={m.role}
                        onChange={(e) => updateMemberRole(m.id, e.target.value as UserRole, m.status)}
                        className="px-2 py-1 border border-[#E2E8F0] rounded bg-white text-[#0F172A]"
                      >
                        <option value="owner">Business Owner</option>
                        <option value="purchase_manager">Purchase Manager</option>
                        <option value="accountant">Accountant</option>
                        <option value="staff">Staff</option>
                      </select>
                    ) : (
                      <span className="text-[#0F172A] font-medium">{ROLE_LABELS[m.role]}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-[#475569]">{m.status}</td>
                  <td className="px-5 py-3 text-right">
                    {canManage && m.id !== actorUid && (
                      <button
                        type="button"
                        onClick={() => removeMember(m.id)}
                        className="p-1.5 rounded text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        title="Remove member"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Role Access Matrix</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                <th className="text-left px-5 py-2.5">Capability</th>
                <th className="text-center px-3 py-2.5">Business Owner</th>
                <th className="text-center px-3 py-2.5">Purchase Manager</th>
                <th className="text-center px-3 py-2.5">Accountant</th>
                <th className="text-center px-3 py-2.5">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
              {[
                ['Manage Suppliers & Catalog', 'Yes', 'Yes', 'View', 'View'],
                ['Create & Edit Purchase Orders', 'Yes', 'Yes', 'View', 'View'],
                ['Approve / Cancel POs', 'Yes', 'Yes', 'No', 'No'],
                ['Record Goods Receiving (GRN)', 'Yes', 'Yes', 'View', 'Yes'],
                ['Manage Invoices & Record Payments', 'Yes', 'View', 'Yes', 'No'],
                ['Upload & View Documents', 'Yes', 'Yes', 'Yes', 'Yes'],
                ['Team & Business Settings', 'Yes', 'No', 'No', 'No'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-5 py-2.5 font-medium text-[#0F172A]">{row[0]}</td>
                  {row.slice(1).map((val, i) => (
                    <td key={i} className={`px-3 py-2.5 text-center ${val === 'Yes' ? 'text-[#15803D] font-medium' : 'text-[#64748B]'}`}>
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member" maxWidth="max-w-md">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input label="Full Name" required value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          <Input label="Email Address" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Select label="Assigned Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}>
            <option value="purchase_manager">Purchase Manager</option>
            <option value="accountant">Accountant</option>
            <option value="staff">Staff</option>
            <option value="owner">Business Owner</option>
          </Select>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit">Send Invite</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
