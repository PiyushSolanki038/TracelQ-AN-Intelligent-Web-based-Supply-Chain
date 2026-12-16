import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Loader2, Mail, Lock, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { FormError } from '@/components/ui';
import GoogleButton from '@/components/GoogleButton';
import AuthLayout, { AuthHeading, TextField, Barcode } from '@/components/AuthLayout';

const STOPS = [
  ['Produced', 'Factory · Rajkot', '08:10'],
  ['Inspected', 'QC passed 5/5', '09:42'],
  ['In transit', 'To Warehouse · Ahmedabad', '11:05'],
  ['Received', 'DC · Mumbai', '18:30'],
];

function LoginAside() {
  return (
    <>
      <div className="text-[13px] font-bold uppercase tracking-[0.14em] text-white/80">Batch label · scan to trace</div>
      <div className="relative mx-auto my-auto w-full max-w-[440px]">
        {/* back tickets */}
        <div className="absolute inset-x-6 -top-5 h-full rotate-[-4deg] rounded-[26px] bg-white/25" />
        <div className="absolute inset-x-3 -top-2.5 h-full rotate-[2deg] rounded-[26px] bg-white/40" />
        {/* main ticket */}
        <div className="relative rounded-[26px] bg-white p-7 text-[#141311] shadow-[0_40px_80px_-30px_rgba(80,20,0,0.55)]">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">Batch ID</div>
              <div className="mt-1 font-mono text-[22px] font-semibold tracking-tight">TRQ-BAT-2026-014</div>
            </div>
            <span className="rotate-[8deg] rounded-lg border-2 border-emerald-600 px-2.5 py-1 text-[12px] font-extrabold uppercase tracking-wider text-emerald-600">Traced</span>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 border-y border-dashed border-zinc-200 py-4 text-[12px]">
            <div><div className="text-zinc-400">Product</div><div className="mt-0.5 font-semibold">Masala Chips</div></div>
            <div><div className="text-zinc-400">Quantity</div><div className="mt-0.5 font-semibold">5,000 packs</div></div>
            <div><div className="text-zinc-400">Expiry</div><div className="mt-0.5 font-semibold">Mar 2027</div></div>
          </div>
          <ol className="mt-5 space-y-3">
            {STOPS.map(([t, s, time], i) => (
              <li key={t} className="flex items-center gap-3">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${i === STOPS.length - 1 ? 'bg-[#ff5a1f] text-white' : 'bg-zinc-900 text-white'}`}><Check size={12} strokeWidth={3} /></span>
                <div className="min-w-0 flex-1"><span className="text-[13px] font-semibold">{t}</span><span className="ml-2 text-[12.5px] text-zinc-500">{s}</span></div>
                <span className="font-mono text-[11.5px] text-zinc-400">{time}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-end justify-between gap-6 rounded-2xl bg-zinc-50 p-4">
            <Barcode value="TRQ-BAT-2026-014" height={40} />
            <span className="shrink-0 font-mono text-[10.5px] text-zinc-400">4 stops<br />0 gaps</span>
          </div>
        </div>
      </div>
      <p className="max-w-sm text-[22px] font-bold leading-[1.2] tracking-[-0.03em] text-white">Every batch has a story. Sign in to read it.</p>
    </>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" />;

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(form.email, form.password); nav('/'); }
    catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <AuthLayout aside={<LoginAside />} footer="Employees sign in with the account their admin created, or with Google using the same email.">
      <form onSubmit={submit} className="animate-in">
        <AuthHeading eyebrow="Welcome back" title={<>Sign in to<br />TraceIQ</>} sub="Use your work email. Your role decides what you see after sign in." />
        <GoogleButton onError={setError} />
        <div className="space-y-4">
          <FormError error={error} />
          <TextField label="Work email" icon={Mail} type="email" autoFocus required autoComplete="email" placeholder="you@company.com"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <TextField label="Password" icon={Lock} type={show ? 'text' : 'password'} required autoComplete="current-password" placeholder="Your password" className="pr-12"
            right={<Link to="/forgot-password" className="font-semibold text-brand-700 hover:underline">Forgot?</Link>}
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="-mt-1 flex justify-end">
            <button type="button" onClick={() => setShow(!show)} className="flex items-center gap-1.5 text-[12px] font-semibold text-zinc-500 hover:text-zinc-900">
              {show ? <EyeOff size={13} /> : <Eye size={13} />}{show ? 'Hide password' : 'Show password'}
            </button>
          </div>
          <button className="btn h-12 w-full text-[14.5px]" disabled={busy}>
            {busy ? <><Loader2 size={16} className="animate-spin" />Signing in…</> : <>Sign in<ArrowRight size={16} /></>}
          </button>
        </div>
        <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 p-4 text-[13px]">
          <div className="font-semibold">New to TraceIQ?</div>
          <div className="mt-0.5 text-zinc-500">Register your company and become its admin. <Link to="/signup" className="font-semibold text-zinc-900 underline-offset-2 hover:underline">Register company →</Link></div>
        </div>
      </form>
    </AuthLayout>
  );
}
