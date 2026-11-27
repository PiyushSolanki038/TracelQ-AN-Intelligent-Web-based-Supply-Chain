import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, BellOff } from 'lucide-react';
import { api } from '@/lib/api';
import { timeAgo } from './ui';

const KEY = 'tq-read-notifications';
const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { return new Set(); } };
const DOT = { red: 'bg-red-500', orange: 'bg-orange-500', amber: 'bg-amber-500' };

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [read, setRead] = useState(readSet);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const load = () => api.get('/notifications').then((r) => setItems(r.data)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const save = (s) => { setRead(new Set(s)); try { localStorage.setItem(KEY, JSON.stringify([...s].slice(-300))); } catch { /* ignore */ } };
  const unread = items.filter((n) => !read.has(n.id)).length;
  const markAll = () => save(new Set([...read, ...items.map((n) => n.id)]));

  return (
    <div className="relative" ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`Notifications (${unread} unread)`}>
        <Bell size={16} />
        {unread > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white ring-2 ring-surface">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="animate-in absolute right-0 top-11 z-50 w-96 overflow-hidden rounded-xl border border-zinc-200 bg-surface shadow-2xl">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
            <div className="text-sm font-semibold">Alerts <span className="font-normal text-zinc-400">· {unread} unread</span></div>
            {unread > 0 && <button onClick={markAll} className="flex items-center gap-1 text-xs text-brand-600 hover:underline"><CheckCheck size={13} />Mark all read</button>}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {items.length === 0 && <div className="flex flex-col items-center gap-2 py-10 text-[13px] text-zinc-400"><BellOff size={20} />Nothing needs attention</div>}
            {items.map((n) => (
              <Link key={n.id} to={n.to} onClick={() => { save(new Set([...read, n.id])); setOpen(false); }}
                className={`flex gap-3 border-b border-zinc-100 px-4 py-3 last:border-0 hover:bg-zinc-100 ${read.has(n.id) ? 'opacity-60' : ''}`}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.tone]} ${read.has(n.id) ? 'opacity-40' : ''}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-zinc-900">{n.title}</div>
                  <div className="truncate text-xs text-zinc-500">{n.text}</div>
                </div>
                <span className="shrink-0 text-[11px] text-zinc-400">{timeAgo(n.at)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
