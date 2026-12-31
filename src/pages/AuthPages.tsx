import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button, Input, Select, Textarea } from '../components/ui/Primitives';
import { businessSchema } from '../lib/validation';
import { CurrencyCode } from '../types';

function AuthFrame({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8FAFC]">
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 bg-white border-r border-[#E2E8F0]">
        <Link to="/" className="font-display font-bold text-lg tracking-tight text-[#0F172A] w-fit">
          STOCKFLOW
        </Link>
        <div className="max-w-sm w-full mx-auto py-10">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">{title}</h1>
          <p className="text-sm text-[#64748B] mt-1.5">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>
        <div className="text-xs text-[#64748B]">Multi-tenant procurement workspace</div>
      </div>
      <div className="hidden lg:block lg:col-span-7 relative overflow-hidden">
        <img
          src="/src/assets/images/hero_warehouse_ops_1798735614302.jpg"
          alt="STOCKFLOW warehouse operations"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-transparent flex items-end p-12">
          <div className="max-w-lg text-white">
            <h2 className="font-display text-2xl font-bold leading-tight">
              Track suppliers, orders, goods receipts, and balances without losing the thread.
            </h2>
            <p className="text-sm text-slate-200 mt-3 leading-relaxed">
              Every quantity received, invoice logged, and payment recorded updates your dashboard and supplier scorecards immediately.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { signInWithGoogle, enterDemoMode, notify } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setLoading(true);
    try {
      const dest = await signInWithGoogle();
      navigate(dest === 'onboarding' ? '/onboarding' : '/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google sign-in failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      title="Sign in to STOCKFLOW"
      subtitle="Access your business procurement workspace with Google Sign-In, or explore the Northstar demo."
    >
      <div className="space-y-4">
        <Button onClick={handleGoogle} disabled={loading} className="w-full py-2.5" variant="secondary">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Continue with Google
        </Button>

        <div className="relative flex items-center py-2">
          <div className="flex-1 border-t border-[#E2E8F0]" />
          <span className="px-3 text-xs text-[#64748B]">or</span>
          <div className="flex-1 border-t border-[#E2E8F0]" />
        </div>

        <Button
          variant="outline"
          className="w-full py-2.5"
          onClick={() => {
            enterDemoMode();
            navigate('/dashboard');
          }}
        >
          Explore Northstar Hardware Demo
          <ArrowRight className="w-4 h-4" />
        </Button>

        <p className="text-xs text-[#64748B] leading-relaxed pt-2">
          Demo mode uses an isolated local dataset with 8 suppliers, 25 SKUs, and 12 purchase orders. Real customer workspaces persist securely in Cloud Firestore.
        </p>

        <p className="text-xs text-[#475569] pt-4 text-center">
          New business?{' '}
          <Link to="/register" className="text-[#1D4ED8] font-medium hover:underline">
            Register your workspace
          </Link>
        </p>
      </div>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const { signInWithGoogle, enterDemoMode, notify } = useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setLoading(true);
    try {
      const dest = await signInWithGoogle();
      navigate(dest === 'onboarding' ? '/onboarding' : '/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to sign in with Google.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame
      title="Create your business workspace"
      subtitle="Verify your identity with Google to provision your isolated STOCKFLOW tenant as Business Owner."
    >
      <div className="space-y-4">
        <Button onClick={handleRegister} disabled={loading} className="w-full py-2.5">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          Register with Google
        </Button>
        <Button
          variant="outline"
          className="w-full py-2.5"
          onClick={() => {
            enterDemoMode();
            navigate('/dashboard');
          }}
        >
          Try Interactive Demo First
        </Button>
        <p className="text-xs text-[#64748B] pt-2 leading-relaxed">
          Authentication uses Google Sign-In configured for this environment. After verifying, you will complete your company profile, currency, tax defaults, and PO numbering prefix.
        </p>
        <p className="text-xs text-[#475569] pt-3 text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-[#1D4ED8] font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthFrame>
  );
}

export function OnboardingPage() {
  const { firebaseUser, completeOnboarding, notify } = useApp();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    name: '',
    industry: 'Wholesale Distribution',
    email: firebaseUser?.email || '',
    phone: '',
    address: '',
    taxId: '',
    currency: 'USD' as CurrencyCode,
    poPrefix: 'PO',
    defaultTaxRate: 8,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = businessSchema.safeParse({
      ...form,
      defaultTaxRate: Number(form.defaultTaxRate),
    });
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      parsed.error.issues.forEach((i) => {
        if (i.path[0]) nextErr[String(i.path[0])] = i.message;
      });
      setErrors(nextErr);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await completeOnboarding(parsed.data);
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create business.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 px-4">
      <div className="max-w-2xl mx-auto bg-white border border-[#E2E8F0] rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-3 pb-5 border-b border-[#E2E8F0]">
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-[#0F172A]">Set up your business</h1>
            <p className="text-xs text-[#64748B]">Configure procurement defaults for your isolated workspace.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Business Name"
              required
              placeholder="e.g. Summit Supply Co."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              error={errors.name}
            />
            <Input
              label="Industry"
              placeholder="Hardware, Manufacturing, Retail..."
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Business Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              error={errors.email}
            />
            <Input
              label="Phone"
              placeholder="+1 (555) 000-0000"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <Textarea
            label="Business Address"
            placeholder="Street, city, state, postal code"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />

          <div className="grid sm:grid-cols-4 gap-4">
            <Select
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value as CurrencyCode })}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="INR">INR (₹)</option>
              <option value="CAD">CAD ($)</option>
              <option value="AUD">AUD ($)</option>
            </Select>
            <Input
              label="PO Prefix"
              required
              value={form.poPrefix}
              onChange={(e) => setForm({ ...form, poPrefix: e.target.value.toUpperCase() })}
              error={errors.poPrefix}
            />
            <Input
              label="Default Tax (%)"
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={form.defaultTaxRate}
              onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })}
              error={errors.defaultTaxRate}
            />
            <Input
              label="GSTIN / Tax ID"
              placeholder="Optional"
              value={form.taxId}
              onChange={(e) => setForm({ ...form, taxId: e.target.value })}
            />
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? 'Creating Workspace...' : 'Create Business Workspace'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
