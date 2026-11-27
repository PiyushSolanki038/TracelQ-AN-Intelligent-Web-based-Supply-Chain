import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, LayoutDashboard, Package, Boxes, MapPin, Truck, ScanSearch, ClipboardCheck, ShieldAlert,
  FileBarChart, Users, ScrollText, Moon, Sun, CornerDownLeft, Settings,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import { useAuth } from '@/context/AuthContext';
import { Badge, Spinner } from './ui';

const PAGES = [
  ['Dashboard', '/', LayoutDashboard], ['Products', '/products', Package], ['Batches', '/batches', Boxes],
  ['Locations', '/locations', MapPin], ['Shipments', '/shipments', Truck], ['Traceability Explorer', '/trace', ScanSearch],
  ['Quality inspections', '/quality', ClipboardCheck], ['Defects & Recalls', '/defects', ShieldAlert], ['Reports', '/reports', FileBarChart],
  ['Users & Roles', '/users', Users, ['ADMIN']], ['Audit Logs', '/audit', ScrollText, ['ADMIN']], ['Profile & settings', '/settings', Settings],
];
const TYPE_ICON = { Batch: Boxes, Shipment: Truck, Product: Package, Location: MapPin, Defect: ShieldAlert };

export default function CommandPalette({ open, onClose }) {
  const nav = useNavigate();
  const { dark, toggle } = useTheme();
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => { if (open) { setQ(''); setResults([]); setActive(0); setTimeout(() => inputRef.current?.focus(), 10); } }, [open]);

  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    setLoading(true);
    const t = setTimeout(() => api.get('/search', { params: { q } }).then((r) => setResults(r.data)).catch(() => setResults([])).finally(() => setLoading(false)), 220);
    return () => clearTimeout(t);
  }, [q]);

  const items = useMemo(() => {
    const ql = q.toLowerCase();
    const looksLikeCode = /^trq-/i.test(q.trim());
    const list = [];
    if (looksLikeCode) list.push({ kind: 'Action', title: `Trace ${q.trim().toUpperCase()}`, icon: ScanSearch, run: () => nav(`/trace?code=${encodeURIComponent(q.trim().toUpperCase())}`) });
    results.forEach((r) => list.push({ kind: r.type, title: r.title, sub: typeof r.sub === 'string' && /^[A-Z_]+$/.test(r.sub) ? r.sub.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : r.sub, status: r.status, icon: TYPE_ICON[r.type], run: () => nav(r.to) }));
    PAGES.filter(([t, , , roles]) => (!roles || roles.includes(user.role)) && t.toLowerCase().includes(ql))
      .forEach(([t, to, icon]) => list.push({ kind: 'Page', title: t, icon, run: () => nav(to) }));
    if ('theme dark light mode'.includes(ql) || !ql) list.push({ kind: 'Action', title: dark ? 'Switch to light mode' : 'Switch to dark mode', icon: dark ? Sun : Moon, run: toggle });
    return list;
  }, [q, results, dark, user.role]); // eslint-disable-line

  function onKey(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter' && items[active]) { items[active].run(); onClose(); }
    if (e.key === 'Escape') onClose();
  }

  if (!open) return null;
  let lastKind = null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div className="animate-in w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-200 bg-surface shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-zinc-200 px-4">
          <Search size={17} className="text-zinc-400" />
          <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey}
            placeholder="Search batches, shipments, products, pages…" className="flex-1 bg-transparent py-4 text-[14px] text-zinc-900 outline-none placeholder:text-zinc-400" />
          {loading && <Spinner />}
          <kbd className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] text-zinc-400">ESC</kbd>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {items.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-zinc-400">No results for “{q}”</div>}
          {items.map((it, i) => {
            const header = it.kind !== lastKind ? (lastKind = it.kind) : null;
            const Icon = it.icon || Search;
            return (
              <div key={`${it.kind}-${it.title}-${i}`}>
                {header && <div className="eyebrow px-3 pb-1 pt-3">{header === 'Page' ? 'Navigate' : header === 'Action' ? 'Actions' : `${header}s`}</div>}
                <button onMouseEnter={() => setActive(i)} onClick={() => { it.run(); onClose(); }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition ${active === i ? 'bg-brand-50 text-zinc-900' : 'text-zinc-700'}`}>
                  <Icon size={15} className={active === i ? 'text-brand-600' : 'text-zinc-400'} />
                  <span className={`flex-1 truncate ${['Batch', 'Shipment', 'Defect'].includes(it.kind) ? 'mono font-medium' : ''}`}>{it.title}{it.sub && <span className="ml-2 font-sans text-xs font-normal text-zinc-400">{it.sub}</span>}</span>
                  {it.status && <Badge value={it.status} />}
                  {active === i && <CornerDownLeft size={13} className="text-zinc-400" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-zinc-200 px-4 py-2 text-[11px] text-zinc-400">
          <span>↑↓ navigate</span><span>↵ open</span><span>Type a Batch ID to trace it</span>
        </div>
      </div>
    </div>
  );
}
