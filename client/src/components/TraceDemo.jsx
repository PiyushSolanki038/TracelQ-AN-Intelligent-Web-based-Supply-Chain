import { useEffect, useRef, useState } from 'react';
import { Search, RotateCcw, ShieldAlert, Factory, Warehouse, Store, ClipboardCheck, Check } from 'lucide-react';
import NetworkMap from './NetworkMap';

/* Self-playing product demo for the landing page (sample data, runs in the browser only) */
const NODES = [
  { id: 'f', name: 'Factory · Rajkot', type: 'FACTORY', stock: 2000 },
  { id: 'w', name: 'Warehouse · Ahmedabad', type: 'WAREHOUSE', stock: 1800 },
  { id: 'd', name: 'DC · Mumbai', type: 'DISTRIBUTION_CENTER', stock: 1200 },
];
const EVENTS = [
  { icon: Factory, t: 'Produced at Factory · Rajkot', s: '5,000 packs · Line 2', tone: 'bg-violet-500', node: 1 },
  { icon: ClipboardCheck, t: 'Quality inspection passed', s: '5 of 5 checks OK', tone: 'bg-emerald-500', node: 1 },
  { icon: Warehouse, t: 'Received at Warehouse · Ahmedabad', s: '3,000 packs', tone: 'bg-sky-500', node: 2 },
  { icon: Store, t: 'Received at DC · Mumbai', s: '1,200 packs', tone: 'bg-sky-500', node: 3 },
  { icon: ShieldAlert, t: 'Defect reported → recall opened', s: 'All 3 sites located instantly', tone: 'bg-[#ff6a2b]', node: 3 },
];

export default function TraceDemo() {
  const [code, setCode] = useState('TRQ-BAT-2026-001');
  const [step, setStep] = useState(0); // 0 = idle, 1..5 = events shown
  const [running, setRunning] = useState(false);
  const timer = useRef(null);

  function run() {
    clearInterval(timer.current);
    setStep(0); setRunning(true);
    let i = 0;
    timer.current = setInterval(() => {
      i += 1; setStep(i);
      if (i >= EVENTS.length) { clearInterval(timer.current); setRunning(false); }
    }, 900);
  }
  useEffect(() => { const t = setTimeout(run, 900); return () => { clearTimeout(t); clearInterval(timer.current); }; }, []);

  const shownNodes = NODES.slice(0, step ? EVENTS[step - 1].node : 0);
  const recall = step >= EVENTS.length;
  const edges = shownNodes.slice(1).map((n, i) => ({ from: shownNodes[i].id, to: n.id, live: recall ? 0 : 1, delayed: recall ? 1 : 0 }));

  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[#141311] p-3 text-white shadow-2xl shadow-zinc-900/25 ring-1 ring-black/5">
      <div className="flex items-center gap-1.5 px-3 pb-3 pt-1">
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />)}
        <div className="mx-auto rounded-full bg-white/5 px-4 py-1 font-mono text-[11px] text-white/40">try it · sample data</div>
      </div>
      <div className="relative rounded-[20px] bg-[#1a1916] p-5">
        <div className="dot-grid pointer-events-none absolute inset-0 rounded-[20px] text-white/[0.05]" />
        <form onSubmit={(e) => { e.preventDefault(); run(); }} className="relative flex gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="Batch ID"
              className="w-full rounded-full bg-white/[0.07] py-2.5 pl-10 pr-3 font-mono text-[13px] text-white outline-none ring-1 ring-white/10 focus:ring-[#ff6a2b]" />
          </div>
          <button className="flex items-center gap-1.5 rounded-full bg-[#ff6a2b] px-5 text-[13px] font-bold text-white transition hover:brightness-110" disabled={running}>
            {step >= EVENTS.length ? <><RotateCcw size={14} />Replay</> : 'Trace'}
          </button>
        </form>

        <div className="relative mt-4 h-[150px] rounded-2xl bg-black/25 px-4 pt-2">
          {shownNodes.length ? <NetworkMap layout="path" inverted height={120} nodes={shownNodes} edges={edges} /> :
            <div className="grid h-full place-items-center text-[12.5px] text-white/35">Searching {code || 'batch'}…</div>}
        </div>

        <ol className="relative mt-4 space-y-2">
          {EVENTS.map((e, i) => {
            const on = i < step;
            return (
              <li key={e.t} className={`flex items-center gap-3 rounded-xl px-3 py-2 transition-all duration-500 ${on ? 'translate-y-0 bg-white/[0.05] opacity-100' : 'translate-y-1 opacity-0'} ${i === EVENTS.length - 1 && on ? 'bg-[#ff6a2b]/15 ring-1 ring-[#ff6a2b]/40' : ''}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${e.tone}`}><e.icon size={13} /></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold">{e.t}</div><div className="truncate text-[11.5px] text-white/50">{e.s}</div></div>
                {on && i < EVENTS.length - 1 && <Check size={14} className="text-white/40" />}
              </li>
            );
          })}
        </ol>
        {recall && (
          <div className="animate-in relative mt-3 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-[#141311]">
            <div><div className="text-[13px] font-bold">5,000 packs located across 3 sites</div><div className="text-[11.5px] text-zinc-500">Hold &amp; recall actions created for each site</div></div>
            <span className="rounded-full bg-[#ff6a2b] px-2.5 py-1 text-[11px] font-bold text-white">1 search</span>
          </div>
        )}
      </div>
    </div>
  );
}
