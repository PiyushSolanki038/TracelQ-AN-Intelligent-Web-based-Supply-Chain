import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Search, Moon, Sun, LogOut, ChevronDown, Package, MapPin, Users, ScrollText, Settings, Boxes, Truck, ScanSearch, ClipboardCheck, ShieldAlert, FileBarChart, BarChart3, ScanLine } from 'lucide-react';
import { ROLES, PAGES } from '@/lib/roles';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/lib/theme';
import CommandPalette from './CommandPalette';
import Notifications from './Notifications';

const ALL_MORE = {
  '/products': [Package, 'Catalogue & SKUs'], '/batches': [Boxes, 'All production batches'], '/shipments': [Truck, 'Movements between sites'],
  '/trace': [ScanSearch, 'Search a Batch ID'], '/quality': [ClipboardCheck, 'Inspection records'], '/defects': [ShieldAlert, 'Defect cases & recalls'],
  '/reports': [FileBarChart, 'CSV, Excel & PDF exports'], '/analytics': [BarChart3, 'Trends, risk & insights'], '/scan': [ScanLine, 'Scan a batch with your phone'], '/locations': [MapPin, 'Factories, warehouses, DCs'],
  '/users': [Users, 'Access control', ['ADMIN']], '/audit': [ScrollText, 'Who changed what', ['ADMIN']], '/settings': [Settings, 'Profile & password'],
};

export const Logo = ({ light }) => (
  <div className="flex items-center gap-2">
    <div className={`grid h-8 w-8 place-items-center rounded-full ${light ? 'bg-white' : 'bg-zinc-900'}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" strokeWidth="2.8" strokeLinecap="round">
        <path d="M6 8h12M12 8v8" stroke={light ? '#141311' : 'var(--color-zinc-50)'} />
        <circle cx="12" cy="18.5" r="2.3" fill="#ff6a2b" />
      </svg>
    </div>
    <span className={`text-[17px] font-extrabold tracking-[-0.04em] ${light ? 'text-white' : 'text-zinc-900'}`}>traceiq</span>
  </div>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const loc = useLocation();
  const [palette, setPalette] = useState(false);
  const [more, setMore] = useState(false);
  const moreRef = useRef(null);
  const initials = user.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
  const role = ROLES[user.role] || ROLES.ADMIN;
  const MAIN = role.main.map((to) => ({ to, label: PAGES[to] }));
  const moreItems = Object.entries(ALL_MORE)
    .filter(([to, [, , roles]]) => !role.main.includes(to) && (!roles || roles.includes(user.role)))
    .map(([to, [icon, text]]) => ({ to, label: PAGES[to], icon, text }));
  const moreActive = moreItems.some((i) => loc.pathname.startsWith(i.to));

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { e.preventDefault(); setPalette(true); }
    };
    const onClick = (e) => { if (moreRef.current && !moreRef.current.contains(e.target)) setMore(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick); };
  }, []);
  useEffect(() => setMore(false), [loc.pathname]);

  return (
    <div className="flex h-screen flex-col">
      <header className="z-30 shrink-0 border-b border-zinc-200/70 bg-zinc-50/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-6 px-6">
          <div className="flex items-center gap-3">
            <NavLink to="/"><Logo /></NavLink>
            {user.company && <span className="hidden max-w-[170px] truncate rounded-full border border-zinc-200 bg-surface px-3 py-1 text-[12px] font-semibold text-zinc-600 2xl:block" title={user.company.name}>{user.company.name}</span>}
          </div>

          <nav className="flex items-center gap-0.5 rounded-full border border-zinc-200/80 bg-surface p-1 shadow-sm">
            {MAIN.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}
                className={({ isActive }) => `rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${isActive ? 'bg-zinc-900 text-zinc-50' : 'text-zinc-500 hover:text-zinc-900'}`}>
                {n.label}
              </NavLink>
            ))}
            <div className="relative" ref={moreRef}>
              <button onClick={() => setMore((m) => !m)} className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${moreActive ? 'bg-zinc-900 text-zinc-50' : 'text-zinc-500 hover:text-zinc-900'}`}>
                More<ChevronDown size={13} />
              </button>
              {more && (
                <div className="animate-in absolute left-1/2 top-11 z-50 w-72 -translate-x-1/2 rounded-2xl border border-zinc-200 bg-surface p-1.5 shadow-2xl">
                  {moreItems.map(({ to, label, icon: Icon, text }) => (
                    <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${isActive ? 'bg-zinc-100' : 'hover:bg-zinc-50'}`}>
                      <div className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 text-zinc-700"><Icon size={15} /></div>
                      <div><div className="text-[13px] font-semibold">{label}</div><div className="text-[11.5px] text-zinc-500">{text}</div></div>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setPalette(true)} className="hidden items-center gap-2 rounded-full border border-zinc-200 bg-surface py-2 pl-3 pr-2 text-[13px] text-zinc-400 transition hover:text-zinc-700 lg:flex">
              <Search size={15} /><span className="w-36 text-left">Search or trace…</span>
              <kbd className="whitespace-nowrap rounded-full bg-zinc-100 px-2 py-0.5 font-sans text-[10.5px] font-semibold text-zinc-500">{isMac ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <button onClick={() => setPalette(true)} className="icon-btn lg:hidden" aria-label="Search"><Search size={16} /></button>
            <Notifications />
            <button className="icon-btn" onClick={toggle} aria-label="Toggle theme" title={dark ? 'Light mode' : 'Dark mode'}>{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
            <NavLink to="/settings" className="flex items-center gap-2 rounded-full border border-zinc-200 bg-surface py-1 pl-1 pr-3 transition hover:border-zinc-300" title={`${user.name} · ${role.label}`}>
              <div className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold text-white" style={{ background: role.color }}>{initials}</div>
              <div className="hidden leading-tight xl:block"><div className="text-[12.5px] font-semibold">{user.name.split(' ')[0]}</div><div className="text-[10.5px] font-semibold" style={{ color: role.color }}>{role.label}</div></div>
            </NavLink>
            <button className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>
          </div>
        </div>
        <div className="h-[3px] w-full" style={{ background: role.color }} title={`Signed in as ${role.label}`} />
      </header>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1360px] px-6 py-8"><Outlet /></div>
      </main>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  );
}
