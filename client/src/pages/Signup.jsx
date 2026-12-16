import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Eye, EyeOff, Building2, ShieldCheck, Users, MapPin, ArrowLeft, ArrowRight, Mail, Lock, UserRound } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { FormError } from '@/components/ui';
import GoogleButton from '@/components/GoogleButton';
import AuthLayout, { AuthHeading, TextField } from '@/components/AuthLayout';

const INDUSTRIES = ['Food & FMCG', 'Pharmaceuticals', 'Electronics', 'Automotive parts', 'Textiles & apparel', 'Chemicals', 'Other'];
const SIZES = ['1–10', '11–50', '51–200', '200+'];

function strength(p) {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s;
}

const NEXT = [
  [Building2, 'Create your workspace', 'Your company gets its own private TraceIQ space.'],
  [MapPin, 'Add your sites', 'Factories, warehouses and distribution centres.'],
  [Users, 'Add your team', 'Give each employee a role and a site.'],
  [ShieldCheck, 'Trace every batch', 'From production to the last delivery.'],
];

// Company sign-up in two steps: company details → administrator account
export default function Signup() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ companyName: '', industry: 'Food & FMCG', size: '11–50', name: '', email: params.get('email') || '', password: '', agree: false });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const st = strength(form.password);
  const initials = form.companyName.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'AC';

  function next(e) { e.preventDefault(); setError(''); setStep(2); }

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api.post('/auth/register-company', { companyName: form.companyName, industry: form.industry, name: form.name, email: form.email, password: form.password });
      await login(form.email, form.password);
      nav('/');
    } catch (err) { setError(errMsg(err)); setBusy(false); }
  }

  const STEPS = ['Company', 'Admin account'];
  const aside = (
    <>
      <div className="text-[13px] font-bold uppercase tracking-[0.14em] text-white/80">Your workspace · live preview</div>
      <div className="relative mx-auto my-auto w-full max-w-[440px]">
        <div className="absolute inset-x-6 -top-5 h-full rotate-[-4deg] rounded-[26px] bg-white/25" />
        <div className="absolute inset-x-3 -top-2.5 h-full rotate-[2deg] rounded-[26px] bg-white/40" />
        <div className="relative rounded-[26px] bg-white p-7 text-[#141311] shadow-[0_40px_80px_-30px_rgba(80,20,0,0.55)]">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#141311] text-[18px] font-extrabold text-white">{initials}</div>
            <div className="min-w-0">
              <div className="truncate text-[21px] font-extrabold tracking-[-0.03em]">{form.companyName || 'Your company'}</div>
              <div className="text-[13px] text-zinc-500">{form.industry} · {form.size} people</div>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-[#ff5a1f] text-[11px] font-bold text-white">
              {(form.name || 'You').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold">{form.name || 'You'}</div><div className="truncate text-[12px] text-zinc-500">{form.email || 'admin@company.com'}</div></div>
            <span className="rounded-full bg-pink-100 px-2.5 py-1 text-[11px] font-bold text-pink-700">Admin</span>
          </div>
          <div className="mt-5 border-t border-dashed border-zinc-200 pt-5">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-400">After you register</div>
            <ol className="mt-3 space-y-2.5">
              {NEXT.map(([Icon, t], i) => (
                <li key={t} className="flex items-center gap-3 text-[13px]">
                  <span className={`grid h-7 w-7 place-items-center rounded-full ${i === 0 ? 'bg-[#ff5a1f] text-white' : 'bg-zinc-100 text-zinc-500'}`}><Icon size={13} /></span>
                  <span className={i === 0 ? 'font-semibold' : 'text-zinc-500'}>{t}</span>
                  <span className="ml-auto font-mono text-[11px] text-zinc-300">0{i + 1}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <p className="max-w-sm text-[22px] font-bold leading-[1.2] tracking-[-0.03em] text-white">One workspace for your factories, warehouses and team.</p>
    </>
  );

  return (
    <AuthLayout aside={aside}>
      <div className="mb-8 flex gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex-1">
            <div className={`h-1.5 rounded-full transition-colors ${step > i ? 'bg-brand-600' : 'bg-zinc-200'}`} />
            <div className={`mt-2 text-[12px] font-semibold ${step > i ? 'text-zinc-900' : 'text-zinc-400'}`}>Step {i + 1} · {label}</div>
          </div>
        ))}
      </div>

      {step === 1 ? (
        <form onSubmit={next} className="animate-in">
          <AuthHeading title="Register your company" sub="This creates your private workspace. You can add sites and employees next." />
          <GoogleButton label="Sign up with Google" onError={setError} />
          <FormError error={error} />
          <div className="space-y-4">
            <TextField label="Company name" icon={Building2} required minLength={2} autoFocus value={form.companyName} onChange={set('companyName')} placeholder="Acme Foods Pvt. Ltd." />
            <label className="block"><span className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">Industry</span>
              <select className="h-12 w-full rounded-2xl border border-zinc-200 bg-surface px-4 text-[14.5px] outline-none focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5" value={form.industry} onChange={set('industry')}>{INDUSTRIES.map((i) => <option key={i}>{i}</option>)}</select></label>
            <div role="group" aria-label="Company size">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">Team size</span>
              <div className="grid grid-cols-4 gap-2">
                {SIZES.map((s) => (
                  <button type="button" key={s} onClick={() => setForm({ ...form, size: s })} aria-pressed={form.size === s}
                    className={`h-11 rounded-2xl border text-[13px] font-semibold transition ${form.size === s ? 'border-zinc-900 bg-zinc-900 text-zinc-50' : 'border-zinc-200 bg-surface text-zinc-600 hover:border-zinc-400'}`}>{s}</button>
                ))}
              </div>
            </div>
            <button className="btn h-12 w-full text-[14.5px]">Continue<ArrowRight size={16} /></button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} className="animate-in">
          <AuthHeading title="Create the admin account" sub={<>You will manage <b className="font-semibold text-zinc-900">{form.companyName}</b> — its sites, employees and roles.</>} />
          <div className="space-y-4">
            <FormError error={error} />
            <TextField label="Your full name" icon={UserRound} required minLength={2} autoFocus value={form.name} onChange={set('name')} placeholder="Your name" autoComplete="name" />
            <TextField label="Work email" icon={Mail} type="email" required value={form.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" />
            <div>
              <TextField label="Password" icon={Lock} type={show ? 'text' : 'password'} required minLength={8} value={form.password} onChange={set('password')} placeholder="At least 8 characters" autoComplete="new-password"
                right={<button type="button" onClick={() => setShow(!show)} className="flex items-center gap-1 font-semibold text-zinc-500 hover:text-zinc-900">{show ? <EyeOff size={13} /> : <Eye size={13} />}{show ? 'Hide' : 'Show'}</button>} />
              <div className="mt-2 flex items-center gap-2">
                <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition ${i < st ? (st >= 3 ? 'bg-emerald-500' : st === 2 ? 'bg-amber-500' : 'bg-red-500') : 'bg-zinc-200'}`} />)}</div>
                <span className="w-14 text-right text-[11px] font-semibold text-zinc-500">{form.password ? ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][st] : ''}</span>
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-zinc-100/70 p-3.5 text-[12.5px] text-zinc-600">
              <input type="checkbox" required checked={form.agree} onChange={set('agree')} className="mt-0.5 h-4 w-4 accent-zinc-900" />
              I am authorised to register {form.companyName || 'this company'} and manage its users.
            </label>
            <div className="flex gap-2">
              <button type="button" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-zinc-200 bg-surface hover:border-zinc-400" onClick={() => { setStep(1); setError(''); }} aria-label="Back"><ArrowLeft size={16} /></button>
              <button className="btn h-12 flex-1 text-[14.5px]" disabled={busy || form.password.length < 8 || !form.agree}>
                {busy ? <><Loader2 size={16} className="animate-spin" />Creating workspace…</> : <>Create workspace<ArrowRight size={16} /></>}
              </button>
            </div>
          </div>
        </form>
      )}
      <p className="mt-8 text-center text-[13px] text-zinc-500">Already registered? <Link to="/login" className="font-semibold text-zinc-900 hover:underline">Sign in</Link></p>
    </AuthLayout>
  );
}
