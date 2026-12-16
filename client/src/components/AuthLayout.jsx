import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import JsBarcode from 'jsbarcode';
import { Logo } from './Layout';

export function Barcode({ value, height = 44, dark = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) JsBarcode(ref.current, value || 'TRACEIQ', { format: 'CODE128', width: 1.6, height, displayValue: false, margin: 0, background: 'transparent', lineColor: dark ? '#ffffff' : '#141311' });
  }, [value, height, dark]);
  return <svg ref={ref} className="h-auto max-w-full" />;
}

/* Shared frame for every auth screen: form on the left, orange "label" panel on the right. Always light. */
export default function AuthLayout({ children, aside, footer }) {
  const { pathname } = useLocation();
  const onLogin = pathname === '/login';
  return (
    <div className="force-light grid min-h-screen bg-zinc-50 text-zinc-900 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-h-screen flex-col px-6 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/home" className="w-fit"><Logo /></Link>
          <nav className="flex rounded-full border border-zinc-200 bg-surface p-1 text-[13px] font-semibold shadow-sm" aria-label="Account">
            <Link to="/login" className={`rounded-full px-4 py-1.5 transition ${onLogin ? 'bg-zinc-900 text-zinc-50' : 'text-zinc-500 hover:text-zinc-900'}`}>Sign in</Link>
            <Link to="/signup" className={`rounded-full px-4 py-1.5 transition ${pathname === '/signup' ? 'bg-zinc-900 text-zinc-50' : 'text-zinc-500 hover:text-zinc-900'}`}>Register</Link>
          </nav>
        </div>
        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-zinc-400">
          <span>{footer || 'Each company gets its own private workspace.'}</span>
          <span className="font-mono">TRACEIQ · {new Date().getFullYear()}</span>
        </div>
      </div>

      <aside className="relative hidden overflow-hidden bg-[#ff5a1f] lg:block">
        <div className="pointer-events-none absolute inset-0 opacity-[0.18]" style={{ backgroundImage: 'repeating-linear-gradient(135deg, #000 0 1px, transparent 1px 14px)' }} />
        <div className="pointer-events-none absolute -bottom-40 -left-40 h-[520px] w-[520px] rounded-full border-[56px] border-white/10" />
        <div className="relative flex h-full flex-col p-12">{aside}</div>
      </aside>
    </div>
  );
}

/* Small helpers reused by the auth forms */
export function AuthHeading({ eyebrow, title, sub }) {
  return (
    <div className="mb-8">
      {eyebrow && <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-[11.5px] font-bold uppercase tracking-[0.08em] text-brand-700"><span className="h-1.5 w-1.5 rounded-full bg-brand-600" />{eyebrow}</div>}
      <h1 className="text-[36px] font-extrabold leading-[1.02] tracking-[-0.05em]">{title}</h1>
      {sub && <p className="mt-3 text-[14.5px] leading-relaxed text-zinc-500">{sub}</p>}
    </div>
  );
}

export function TextField({ label, right, icon: Icon, className = '', ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[12.5px] font-semibold text-zinc-700">{label}{right}</span>
      <span className="relative block">
        {Icon && <Icon size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400" />}
        <input {...props} className={`h-12 w-full rounded-2xl border border-zinc-200 bg-surface text-[14.5px] outline-none transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 ${Icon ? 'pl-11' : 'pl-4'} pr-4 ${className}`} />
      </span>
    </label>
  );
}
