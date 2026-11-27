import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, ScanSearch, ShieldAlert, Truck, ClipboardCheck, Boxes, ScrollText,
  Factory, Warehouse, Store, Check, Printer, Bell, Command, Lock, X, Plus, Minus, FileSpreadsheet, Sparkles, Clock,
} from 'lucide-react';
import TraceDemo from '@/components/TraceDemo';
import { Logo } from '@/components/Layout';
import NetworkMap from '@/components/NetworkMap';
import { useAuth } from '@/context/AuthContext';

const demo = {
  nodes: [
    { id: 'f1', name: 'Factory · Rajkot', type: 'FACTORY', stock: 2000 }, { id: 'f2', name: 'Factory · Vadodara', type: 'FACTORY', stock: 5000 },
    { id: 'w1', name: 'Warehouse · Ahmedabad', type: 'WAREHOUSE', stock: 1800 }, { id: 'w2', name: 'Warehouse · Surat', type: 'WAREHOUSE', stock: 3950 },
    { id: 'd1', name: 'DC · Mumbai', type: 'DISTRIBUTION_CENTER', stock: 1200 },
  ],
  edges: [{ from: 'f1', to: 'w1' }, { from: 'f2', to: 'w2' }, { from: 'w1', to: 'd1', live: 1 }, { from: 'f1', to: 'd1', delayed: 1 }, { from: 'f2', to: 'w1', live: 1 }],
};

const FEATURES = [
  { icon: ScanSearch, title: 'Batch-level traceability', text: 'Every batch gets a unique ID. Search it once and see where it was made, every site it reached and what is left where.', span: 'md:col-span-2' },
  { icon: ShieldAlert, title: 'Defect & recall support', text: 'Open a case and instantly see every recorded destination, units on hand and in transit — then track hold and recall actions.' },
  { icon: ClipboardCheck, title: 'Quality gates', text: 'Checklists, outcomes and attachments. A failed inspection puts the batch on hold automatically.' },
  { icon: Truck, title: 'Shipments with rules', text: 'Quantities are checked against recorded stock. Held batches cannot be dispatched. Short receipts are logged.', span: 'md:col-span-2' },
  { icon: ScrollText, title: 'Complete audit trail', text: 'Who created or changed what, and when — for every important record.' },
  { icon: Boxes, title: 'Live stock by location', text: 'Know exactly how many units of each batch sit at each factory, warehouse and distribution centre.' },
  { icon: Bell, title: 'Alerts that matter', text: 'Holds, delays, open defects and expiring batches surface in one place.' },
];

const STEPS = [
  ['01', 'Produce', 'Create a batch at a factory. TraceIQ assigns an ID like TRQ-BAT-2026-001 and records the stock.', Factory],
  ['02', 'Inspect', 'Quality inspectors record checklists and outcomes. Failures hold the batch before it can move.', ClipboardCheck],
  ['03', 'Ship', 'Dispatch and receive between sites. Every movement updates stock and the batch timeline.', Truck],
  ['04', 'Trace & recall', 'When something goes wrong, trace the batch and act on every recorded destination.', ScanSearch],
];

const ROLES = [
  ['Administrator', 'Users, locations, audit logs and full visibility.'],
  ['Production manager', 'Products, batches and production records.'],
  ['Warehouse manager', 'Receipts, dispatches, transfers and damaged stock — scoped to their site.'],
  ['Distributor', 'Incoming batches and onward distribution — scoped to their site.'],
  ['Quality inspector', 'Inspections, holds, releases, defect cases and recalls.'],
];

const TIMELINE = [
  ['Batch created', 'Factory · Rajkot · 5,000 units', 'violet'],
  ['Inspection passed', 'All 5 checklist items OK', 'green'],
  ['Received', 'Warehouse · Ahmedabad · 3,000 units', 'green'],
  ['Received', 'DC · Mumbai · 1,200 units', 'green'],
  ['Inspection failed', 'Foreign particles in sampled packs', 'red'],
  ['Recall in progress', '3 sites · 5,000 units located', 'orange'],
];
const DOT = { violet: 'bg-violet-500', green: 'bg-emerald-500', red: 'bg-red-500', orange: 'bg-[#ff6a2b]' };

const FAQ = [
  ['Do I need barcode or QR scanners?', 'No. Every batch gets a unique ID you can search from any browser. Printed labels carry a barcode, so a USB scanner works if you have one — but it is optional.'],
  ['Is my company data private?', 'Yes. Each company gets its own workspace and every request is limited to your company on the server. Other companies can never see your batches, sites or people.'],
  ['Can my warehouse and quality teams use it?', 'Yes. You add employees with one of five roles. Warehouse staff and distributors can be limited to their own site.'],
  ['How long does setup take?', 'Register your company, add a factory and a product, and you can create and trace your first batch in a few minutes.'],
  ['What happens when a batch is defective?', 'Open a defect case and TraceIQ lists every site that received the batch, with quantities, so you can hold and recall stock immediately.'],
];

export default function Landing() {
  const { user } = useAuth();
  const nav = useNavigate();
  const primary = user ? { to: '/', label: 'Open dashboard' } : { to: '/login', label: 'Sign in' };
  const [email, setEmail] = useState('');
  const [openFaq, setOpenFaq] = useState(0);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const onScroll = () => setSticky(window.scrollY > 700);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const start = (e) => { e.preventDefault(); nav(`/signup${email ? `?email=${encodeURIComponent(email)}` : ''}`); };

  return (
    <div className="force-light min-h-screen bg-zinc-50 text-zinc-900">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/60 bg-zinc-50/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-6">
          <Link to="/home"><Logo /></Link>
          <nav className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-surface p-1 shadow-sm md:flex">
            {[['Features', '#features'], ['How it works', '#how'], ['Recalls', '#recall'], ['FAQ', '#faq']].map(([l, h]) => (
              <a key={h} href={h} className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-zinc-500 transition hover:text-zinc-900">{l}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!user && <Link to="/login" className="hidden text-[13px] font-semibold text-zinc-600 hover:text-zinc-900 sm:block">Sign in</Link>}
            <Link to={user ? '/' : '/signup'} className="btn">{user ? 'Open dashboard' : 'Get started free'}<ArrowRight size={14} /></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-[1200px] items-center gap-12 px-6 pb-20 pt-14 md:pt-20 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-surface px-3 py-1.5 text-[12px] font-semibold text-zinc-600 shadow-sm">
            <Sparkles size={13} className="text-brand-600" />Traceability for manufacturers & distributors
          </div>
          <h1 className="text-[44px] font-extrabold leading-[1.0] tracking-[-0.055em] md:text-[58px]">
            Find every bad batch<br /><span className="text-brand-600">in one search.</span>
          </h1>
          <p className="mt-6 max-w-lg text-[16.5px] leading-relaxed text-zinc-500">
            Track every batch from factory to final delivery. When a quality problem appears, TraceIQ shows exactly where the stock went — so you recall in minutes, not days.
          </p>
          {user ? (
            <Link to="/" className="btn mt-8 px-6 py-3 text-[14px]">Open dashboard<ArrowRight size={15} /></Link>
          ) : (
            <form onSubmit={start} className="mt-8 flex max-w-md flex-col gap-2 rounded-[22px] border border-zinc-200 bg-surface p-1.5 shadow-lg shadow-zinc-900/5 sm:flex-row">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Work email" aria-label="Work email"
                className="min-w-0 flex-1 rounded-full bg-transparent px-4 py-2.5 text-[14px] outline-none placeholder:text-zinc-400" />
              <button className="btn px-6 py-3 text-[14px]">Start free<ArrowRight size={15} /></button>
            </form>
          )}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-zinc-500">
            {['Free to start', 'Set up in minutes', 'Private company workspace'].map((t) => (
              <span key={t} className="flex items-center gap-1.5"><Check size={14} className="text-emerald-600" />{t}</span>
            ))}
          </div>
          <div className="mt-10 grid max-w-md grid-cols-3 divide-x divide-zinc-200 border-y border-zinc-200 py-4">
            {[['1', 'search to trace a batch'], ['5', 'roles, each with its own view'], ['0', 'spreadsheets to maintain']].map(([n, l]) => (
              <div key={l} className="px-4 first:pl-0"><div className="num text-[26px] leading-none">{n}</div><div className="mt-1.5 text-[11.5px] leading-snug text-zinc-500">{l}</div></div>
            ))}
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-8 -z-10 rounded-[48px] bg-gradient-to-br from-brand-100 via-transparent to-transparent blur-2xl" />
          <TraceDemo />
          <p className="mt-3 text-center text-[12px] text-zinc-400">Interactive preview with sample data — press <b className="font-semibold text-zinc-500">Trace</b>.</p>
        </div>
      </section>

      {/* Problem strip */}
      <section className="border-y border-zinc-200/70 bg-surface">
        <div className="mx-auto grid max-w-[1200px] gap-px bg-zinc-200/70 md:grid-cols-4">
          {[
            ['Scattered records', 'Batches, shipments and quality data live in separate spreadsheets.'],
            ['Slow investigations', 'When a defect appears, nobody knows where the batch went.'],
            ['No accountability', 'Changes happen without a record of who did what.'],
            ['Late surprises', 'Delays and holds are discovered after they become problems.'],
          ].map(([t, d], i) => (
            <div key={t} className="bg-surface p-7">
              <div className="font-mono text-[11px] font-semibold text-brand-600">0{i + 1} · THE PROBLEM</div>
              <div className="mt-3 text-[15px] font-bold tracking-tight">{t}</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-500">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-[1200px] scroll-mt-20 px-6 py-24">
        <div className="max-w-2xl">
          <div className="eyebrow mb-3">Features</div>
          <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em] md:text-[48px]">One system from the factory floor to the last delivery.</h2>
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, span }) => (
            <div key={title} className={`card group rounded-3xl p-7 transition hover:-translate-y-0.5 ${span || ''}`}>
              <div className="grid h-11 w-11 place-items-center rounded-full bg-zinc-100 text-zinc-900 transition group-hover:bg-brand-600 group-hover:text-white"><Icon size={19} /></div>
              <h3 className="mt-6 text-[17px] font-bold tracking-tight">{title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-zinc-500">{text}</p>
            </div>
          ))}
          <div className="flex flex-col justify-between gap-6 rounded-3xl bg-zinc-900 p-7 text-zinc-50 md:col-span-3 md:flex-row md:items-center">
            <div className="flex gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold"><Command size={11} className="mr-1 inline" />Ctrl K search</span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold"><Printer size={11} className="mr-1 inline" />Barcode labels</span>
            </div>
            <div className="md:order-first">
              <h3 className="text-[17px] font-bold tracking-tight">Built for speed</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-zinc-400">Jump to any batch from anywhere, print scannable labels and export reports to CSV.</p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-16 bg-[#141311] py-24 text-white">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <div className="mb-3 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white/40">How it works</div>
              <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em] md:text-[48px]">Four steps. Every movement recorded.</h2>
            </div>
            <p className="max-w-sm text-[14px] leading-relaxed text-white/50">Every step writes to the batch timeline and the audit log, so the history is built automatically as work happens.</p>
          </div>
          <div className="mt-14 grid gap-4 md:grid-cols-4">
            {STEPS.map(([n, t, d, Icon], i) => (
              <div key={n} className="relative rounded-3xl bg-white/[0.05] p-6 ring-1 ring-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] text-[#ff6a2b]">{n}</span>
                  <Icon size={18} className="text-white/40" />
                </div>
                <h3 className="mt-10 text-[20px] font-bold tracking-tight">{t}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-white/55">{d}</p>
                {i < 3 && <ArrowRight size={16} className="absolute -right-3 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-[#141311] text-white/30 md:block" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recall scenario */}
      <section id="recall" className="mx-auto max-w-[1200px] scroll-mt-20 px-6 py-24">
        <div className="grid items-center gap-12 md:grid-cols-2">
          <div>
            <div className="eyebrow mb-3">When something goes wrong</div>
            <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em]">From complaint to every affected site — in one search.</h2>
            <p className="mt-5 text-[15px] leading-relaxed text-zinc-500">
              A customer reports foreign particles in a pack. Search the Batch ID and TraceIQ reconstructs the batch's recorded journey:
              where it was produced, which warehouses and distributors received it, and how many units sit at each site right now.
            </p>
            <ul className="mt-6 space-y-3">
              {['Failed inspection automatically holds remaining stock', 'Defect case lists every recorded destination with quantities', 'Hold and recall actions tracked per location until complete'].map((t) => (
                <li key={t} className="flex items-start gap-3 text-[14px]"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Check size={12} strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
            <p className="mt-6 flex items-start gap-2 rounded-2xl bg-zinc-100 p-4 text-[12.5px] text-zinc-500">
              <Lock size={14} className="mt-0.5 shrink-0" />TraceIQ traces products using the movement and shipment records entered into the system. It cannot locate units that were never recorded.
            </p>
          </div>
          <div className="card rounded-3xl p-6">
            <div className="mb-5 flex items-center justify-between">
              <div><div className="font-mono text-[15px] font-semibold">TRQ-BAT-2026-001</div><div className="text-[12.5px] text-zinc-500">Classic Biscuits · 5,000 units</div></div>
              <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11.5px] font-semibold text-red-700 ring-1 ring-inset ring-red-600/15">Recalled</span>
            </div>
            <ol className="relative">
              {TIMELINE.map(([t, d, c], i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < TIMELINE.length - 1 && <span className="absolute left-[7px] top-5 h-[calc(100%-12px)] w-px bg-zinc-200" />}
                  <span className={`relative z-10 mt-1 h-[15px] w-[15px] shrink-0 rounded-full ring-4 ring-surface ${DOT[c]}`} />
                  <div><div className="text-[13.5px] font-semibold">{t}</div><div className="text-[12.5px] text-zinc-500">{d}</div></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Before / after */}
      <section className="mx-auto max-w-[1200px] px-6 pb-24">
        <div className="mb-10 max-w-2xl">
          <div className="eyebrow mb-3">Why switch</div>
          <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em]">Same defect. Two very different days.</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-zinc-200 bg-zinc-100/60 p-7">
            <div className="flex items-center gap-2 text-[13px] font-bold text-zinc-500"><FileSpreadsheet size={16} />With spreadsheets</div>
            <ul className="mt-5 space-y-3.5">
              {['Search 6 different sheets for the batch number', 'Call each warehouse to ask what they received', 'Guess quantities that already shipped onward', 'No record of who changed what', 'Recall takes days — stock keeps moving'].map((t) => (
                <li key={t} className="flex items-start gap-3 text-[14px] text-zinc-600"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-100 text-red-600"><X size={12} strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2 text-[13px] font-semibold text-red-600"><Clock size={15} />2–3 days to locate stock</div>
          </div>
          <div className="rounded-3xl bg-[#141311] p-7 text-white">
            <div className="flex items-center gap-2 text-[13px] font-bold text-white/60"><Logo light />&nbsp;</div>
            <ul className="mt-5 space-y-3.5">
              {['Type the Batch ID once', 'See every site that received it, with quantities', 'Remaining stock is held automatically', 'Every action is in the audit log', 'Hold and recall actions tracked per site'].map((t) => (
                <li key={t} className="flex items-start gap-3 text-[14px] text-white/80"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#ff6a2b] text-white"><Check size={12} strokeWidth={3} /></span>{t}</li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2 text-[13px] font-semibold text-[#ff9a6c]"><Clock size={15} />Minutes, from one screen</div>
          </div>
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="border-t border-zinc-200/70 bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="grid gap-12 md:grid-cols-[1fr_1.4fr]">
            <div>
              <div className="eyebrow mb-3">Role-based access</div>
              <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em]">Everyone sees what they need. Nothing more.</h2>
              <p className="mt-5 text-[15px] leading-relaxed text-zinc-500">Permissions are enforced on the server — not just by hiding buttons. Warehouse and distributor accounts can be scoped to a single site.</p>
              <div className="mt-8 flex gap-6">
                {[[Factory, 'Factories'], [Warehouse, 'Warehouses'], [Store, 'Distribution']].map(([I, l]) => (
                  <div key={l} className="flex items-center gap-2 text-[13px] font-semibold text-zinc-600"><I size={16} />{l}</div>
                ))}
              </div>
            </div>
            <div className="divide-y divide-zinc-200/70 rounded-3xl border border-zinc-200/70">
              {ROLES.map(([r, d], i) => (
                <div key={r} className="flex items-center gap-5 px-6 py-5">
                  <span className="font-mono text-[12px] text-zinc-400">0{i + 1}</span>
                  <div className="flex-1"><div className="text-[15px] font-bold tracking-tight">{r}</div><div className="text-[13px] text-zinc-500">{d}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto grid max-w-[1200px] scroll-mt-20 gap-12 px-6 py-24 md:grid-cols-[1fr_1.5fr]">
        <div>
          <div className="eyebrow mb-3">FAQ</div>
          <h2 className="text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em]">Questions before you start?</h2>
          <p className="mt-4 text-[15px] text-zinc-500">Still unsure? Register your company — it takes a minute and you can explore with your own data.</p>
        </div>
        <div className="divide-y divide-zinc-200 rounded-3xl border border-zinc-200 bg-surface">
          {FAQ.map(([q, a], i) => (
            <div key={q}>
              <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[15px] font-bold tracking-tight" aria-expanded={openFaq === i}>
                {q}<span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-zinc-100">{openFaq === i ? <Minus size={14} /> : <Plus size={14} />}</span>
              </button>
              {openFaq === i && <p className="animate-in -mt-1 px-6 pb-5 text-[14px] leading-relaxed text-zinc-500">{a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-[1200px] px-6 py-24">
        <div className="relative overflow-hidden rounded-[36px] bg-brand-600 px-8 py-16 text-center text-white md:px-16">
          <div className="dot-grid pointer-events-none absolute inset-0 text-white/15" />
          <h2 className="relative mx-auto max-w-2xl text-[38px] font-extrabold leading-[1.05] tracking-[-0.045em] md:text-[52px]">Set up your company in a minute.</h2>
          <p className="relative mx-auto mt-4 max-w-lg text-[15px] text-white/80">Register your company, add your sites and team, and trace your first batch today.</p>
          <Link to={user ? '/' : '/signup'} className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-[14px] font-bold text-[#141311] transition hover:bg-white/90">{user ? 'Open dashboard' : 'Register your company'}<ArrowUpRight size={16} /></Link>
        </div>
      </section>

      {!user && (
        <div className={`fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 transition-all duration-300 ${sticky ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'}`}>
          <div className="flex items-center gap-4 rounded-full bg-[#141311] py-2 pl-5 pr-2 text-white shadow-2xl">
            <span className="hidden text-[13px] font-semibold sm:block">Trace your first batch today</span>
            <Link to="/signup" className="rounded-full bg-[#ff6a2b] px-5 py-2 text-[13px] font-bold transition hover:brightness-110">Get started free</Link>
          </div>
        </div>
      )}

      <footer className="border-t border-zinc-200/70 pb-16">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-[12.5px] text-zinc-500">
          <Logo />
          <span>Supply chain traceability & quality management · React · Express · Prisma · Supabase</span>
          <span>© {new Date().getFullYear()} TraceIQ</span>
        </div>
      </footer>
    </div>
  );
}
