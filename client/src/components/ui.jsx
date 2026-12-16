import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronRight, Inbox, CheckCircle2, AlertCircle, Loader2, ChevronLeft, ArrowUpRight } from 'lucide-react';

/* ---------- Formatting ---------- */
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const fmtNum = (n) => (n ?? 0).toLocaleString('en-IN');
export const human = (s) => (s ? s.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : '—');
export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < -86400) return `in ${Math.ceil(-s / 86400)}d`;
  if (s < 0) return 'today';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

/* ---------- Status badge ---------- */
const TONES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 [&>i]:bg-emerald-500',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20 [&>i]:bg-amber-500',
  red: 'bg-red-50 text-red-700 ring-red-600/15 [&>i]:bg-red-500',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15 [&>i]:bg-violet-500',
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/15 [&>i]:bg-blue-500',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/15 [&>i]:bg-sky-500',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20 [&>i]:bg-orange-500',
  zinc: 'bg-zinc-100 text-zinc-600 ring-zinc-500/15 [&>i]:bg-zinc-400',
};
const STATUS_TONE = {
  ACTIVE: 'green', ON_HOLD: 'amber', DEFECTIVE: 'red', RECALLED: 'violet',
  PLANNED: 'zinc', DISPATCHED: 'blue', IN_TRANSIT: 'sky', DELIVERED: 'green', DELAYED: 'orange', CANCELLED: 'zinc',
  PASSED: 'green', FAILED: 'red', NEEDS_REVIEW: 'amber',
  OPEN: 'red', INVESTIGATING: 'amber', RESOLVED: 'green', CLOSED: 'zinc',
  LOW: 'zinc', MEDIUM: 'amber', HIGH: 'orange', CRITICAL: 'red',
  PENDING: 'zinc', IN_PROGRESS: 'blue', COMPLETED: 'green',
  FACTORY: 'violet', WAREHOUSE: 'blue', DISTRIBUTION_CENTER: 'sky',
  HOLD: 'amber', RECALL: 'red',
};
export function Badge({ value, tone }) {
  const t = TONES[tone || STATUS_TONE[value] || 'zinc'];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ${t}`}>
      <i className="h-1.5 w-1.5 rounded-full" />{human(value)}
    </span>
  );
}

/* ---------- Layout pieces ---------- */
export function PageHeader({ title, description, crumbs, action }) {
  return (
    <div className="mb-6">
      {crumbs && (
        <nav className="mb-2 flex items-center gap-1 text-xs text-zinc-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={12} />}
              {c.to ? <Link to={c.to} className="hover:text-zinc-900">{c.label}</Link> : <span className="text-zinc-700">{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.035em] text-zinc-900">{title}</h1>
          {description && <p className="mt-1 text-[13px] text-zinc-500">{description}</p>}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'brand', hint, to }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600', sky: 'bg-sky-50 text-sky-600', orange: 'bg-orange-50 text-orange-600',
  };
  const dot = { brand: 'bg-brand-600', green: 'bg-emerald-600', amber: 'bg-amber-600', red: 'bg-red-600', sky: 'bg-sky-600', orange: 'bg-orange-600' }[tone];
  const body = (
    <div className="card group relative overflow-hidden transition hover:border-zinc-300">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[12px] font-medium text-zinc-500"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</div>
        {Icon && <Icon size={15} className="text-zinc-400 transition group-hover:text-zinc-700" />}
      </div>
      <div className="num mt-4 text-[36px] leading-none text-zinc-900">{fmtNum(value)}</div>
      <div className="mt-2 h-4 text-[11.5px] text-zinc-400">{hint}</div>
      {to && <ArrowUpRight size={14} className="absolute bottom-4 right-4 text-zinc-300 opacity-0 transition group-hover:opacity-100" />}
    </div>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export const KV = ({ items, cols = 3 }) => (
  <dl className={`grid gap-x-6 gap-y-4 ${cols === 2 ? 'grid-cols-2' : cols === 4 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2 md:grid-cols-3'}`}>
    {items.map(([k, v]) => (
      <div key={k}><dt className="text-xs text-zinc-500">{k}</dt><dd className="mt-1 font-medium text-zinc-900">{v ?? '—'}</dd></div>
    ))}
  </dl>
);

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-zinc-400"><Icon size={22} /></div>
      <div className="text-sm font-medium text-zinc-900">{title}</div>
      {text && <p className="mt-1 max-w-sm text-[13px] text-zinc-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Spinner = ({ size = 16 }) => <Loader2 size={size} className="animate-spin text-zinc-400" />;
export const PageLoader = () => (
  <div className="space-y-4">
    <div className="skeleton h-7 w-56" /><div className="skeleton h-4 w-80" />
    <div className="grid grid-cols-4 gap-4 pt-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>
    <div className="skeleton h-72 rounded-xl" />
  </div>
);

/* ---------- Data table with skeleton, empty state, pagination ---------- */
export function DataTable({ columns, rows, onRowClick, loading, empty, pageSize = 12, toolbar }) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil((rows?.length || 0) / pageSize));
  const p = Math.min(page, pages);
  const shown = useMemo(() => (rows || []).slice((p - 1) * pageSize, p * pageSize), [rows, p, pageSize]);

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200/70 bg-surface shadow-[0_1px_2px_rgba(28,27,25,0.04),0_8px_24px_-12px_rgba(28,27,25,0.08)] dark:shadow-none">
      {toolbar && <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 px-4 py-3">{toolbar}</div>}
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-zinc-200">
              {columns.map((c) => <th key={c.key} className={`whitespace-nowrap px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-400 ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {loading && [0, 1, 2, 3, 4].map((i) => (
              <tr key={i} className="border-b border-zinc-50">{columns.map((c) => <td key={c.key} className="px-4 py-3.5"><div className="skeleton h-3.5 w-3/4" /></td>)}</tr>
            ))}
            {!loading && shown.map((r) => (
              <tr key={r.id} onClick={() => onRowClick?.(r)} className={`border-b border-zinc-100 last:border-0 ${onRowClick ? 'cursor-pointer transition hover:bg-zinc-100/60' : ''}`}>
                {columns.map((c) => <td key={c.key} className={`whitespace-nowrap px-4 py-2.5 text-zinc-700 ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>{c.render ? c.render(r) : r[c.key] ?? '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!loading && rows?.length === 0 && (empty || <EmptyState />)}
      {!loading && pages > 1 && (
        <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
          <span>Showing {(p - 1) * pageSize + 1}–{Math.min(p * pageSize, rows.length)} of {rows.length}</span>
          <div className="flex gap-1">
            <button className="btn-ghost btn-sm" disabled={p === 1} onClick={() => setPage(p - 1)}><ChevronLeft size={14} /></button>
            <button className="btn-ghost btn-sm" disabled={p === pages} onClick={() => setPage(p + 1)}><ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, title, description, onClose, children, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 pt-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div className={`animate-in w-full ${width} rounded-2xl border border-zinc-200 bg-surface shadow-2xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-zinc-100 px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-zinc-500">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"><X size={16} /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
export const ModalFooter = ({ onCancel, submitLabel = 'Save', busy, danger }) => (
  <div className="-mx-6 -mb-5 mt-6 flex justify-end gap-2 rounded-b-2xl border-t border-zinc-100 bg-zinc-50/60 px-6 py-3.5">
    <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>
    <button className={danger ? 'btn-danger' : 'btn'} disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{submitLabel}</button>
  </div>
);

// Wraps the control in a <label> so clicking the label focuses it and screen readers announce it.
// Use `group` for fields that hold several buttons/checkboxes.
export const Field = ({ label, hint, error, children, className = '', group }) => {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className={`block ${className}`} role={group ? 'group' : undefined} aria-label={group ? label : undefined}>
      <span className="label">{label}</span>{children}
      {error ? <p className="mt-1 text-[11px] font-medium text-red-600">{error}</p> : hint && <p className="mt-1 text-[11px] text-zinc-400">{hint}</p>}
    </Tag>
  );
};
export const FormError = ({ error }) => error ? (
  <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700"><AlertCircle size={15} className="mt-0.5 shrink-0" />{error}</div>
) : null;

/* ---------- Tabs ---------- */
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 border-b border-zinc-200">
      {tabs.map((t) => (
        <button key={t.value} onClick={() => onChange(t.value)}
          className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-medium transition ${value === t.value ? 'border-brand-600 text-zinc-900' : 'border-transparent text-zinc-500 hover:text-zinc-800'}`}>
          {t.label}{t.count != null && <span className="rounded-full bg-zinc-100 px-1.5 text-[11px] text-zinc-600">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Segmented = ({ options, value, onChange }) => (
  <div className="inline-flex rounded-full border border-zinc-200 bg-zinc-100 p-0.5">
    {options.map((o) => (
      <button key={o.value} onClick={() => onChange(o.value)}
        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${value === o.value ? 'bg-surface text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'}`}>{o.label}</button>
    ))}
  </div>
);

export const CodeLink = ({ to, children }) => (
  <Link to={to} onClick={(e) => e.stopPropagation()} className="mono inline-flex items-center gap-0.5 font-medium text-brand-600 hover:text-brand-700 hover:underline">{children}<ArrowUpRight size={12} className="opacity-60" /></Link>
);

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
const ConfirmCtx = createContext(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const [dialog, setDialog] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (v) => { dialog?.resolve(v); setDialog(null); };
  const toast = useCallback((message, type = 'success') => {
    const id = Math.random();
    setItems((x) => [...x, { id, message, type }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
     <ConfirmCtx.Provider value={confirm}>
      {children}
      {dialog && (
        <Modal open title={dialog.title} description={dialog.message} onClose={() => close(false)} width="max-w-md">
          {dialog.body}
          <div className="-mx-6 -mb-5 mt-2 flex justify-end gap-2 rounded-b-2xl border-t border-zinc-100 bg-zinc-50/60 px-6 py-3.5">
            <button className="btn-ghost" onClick={() => close(false)}>Cancel</button>
            <button autoFocus className={dialog.danger ? 'btn-danger' : 'btn'} onClick={() => close(true)}>{dialog.confirmLabel || 'Confirm'}</button>
          </div>
        </Modal>
      )}
      <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="animate-in flex min-w-72 items-center gap-2.5 rounded-xl border border-zinc-200 bg-surface px-4 py-3 text-[13px] shadow-lg">
            {t.type === 'error' ? <AlertCircle size={16} className="text-red-500" /> : <CheckCircle2 size={16} className="text-emerald-500" />}
            {t.message}
          </div>
        ))}
      </div>
     </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
