import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Boxes, Truck, Clock, ShieldAlert, ArrowUpRight, CheckCircle2, Package } from 'lucide-react';
import { useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useTheme, chartTheme } from '@/lib/theme';
import { Badge, PageLoader, EmptyState, fmtDate, fmtNum, timeAgo, human } from '@/components/ui';
import NetworkMap from '@/components/NetworkMap';
import RoleWorkspace from '@/components/RoleWorkspace';

const PIE = { ACTIVE: '#10b981', ON_HOLD: '#f59e0b', DEFECTIVE: '#ef4444', RECALLED: '#8b5cf6' };
const INSP = { PASSED: '#10b981', FAILED: '#ef4444', NEEDS_REVIEW: '#f59e0b' };
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

const Panel = ({ title, sub, action, children, className = '' }) => (
  <section className={`card flex flex-col rounded-3xl p-6 ${className}`}>
    <div className="mb-4 flex items-start justify-between gap-3">
      <div><h3 className="card-title">{title}</h3>{sub && <p className="mt-0.5 text-[12px] text-zinc-500">{sub}</p>}</div>
      {action}
    </div>
    <div className="flex-1">{children}</div>
  </section>
);
const MoreLink = ({ to, children = 'View all' }) => (
  <Link to={to} className="flex items-center gap-0.5 text-[12px] font-medium text-zinc-500 hover:text-zinc-900">{children}<ArrowUpRight size={12} /></Link>
);

export default function Dashboard() {
  const { user } = useAuth();
  const { dark } = useTheme();
  const ct = chartTheme(dark);
  const { data: d, loading } = useApi('/dashboard');
  if (loading || !d) return <PageLoader />;
  const k = d.kpis;
  const totalBatches = d.batchStatus.reduce((s, x) => s + x.value, 0);
  const totalInsp = d.inspections.reduce((s, x) => s + x.value, 0);
  const moved = d.flow.reduce((s, x) => s + x.dispatched, 0);
  const healthy = totalBatches ? Math.round((d.batchStatus[0].value / totalBatches) * 100) : 0;
  const attention = d.alerts.length + d.delayed.length;

  return (
    <div className="space-y-4">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-2">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <h1 className="text-[34px] font-extrabold leading-tight tracking-[-0.045em]">{greet()}, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            {attention === 0 ? 'Your supply chain is running clean — nothing needs attention.' : <><span className="font-semibold text-brand-600">{attention} item{attention > 1 ? 's' : ''}</span> need{attention === 1 ? 's' : ''} your attention today.</>}
          </p>
        </div>
        <Link to="/trace" className="btn-ghost">Trace a batch</Link>
      </header>

      <RoleWorkspace user={user} />

      <div className="eyebrow pt-4">Network overview</div>
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="relative overflow-hidden rounded-3xl bg-[#141311] p-6 text-white lg:col-span-8">
          <div className="dot-grid pointer-events-none absolute inset-0 text-white/[0.06]" />
          <div className="relative mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-white/50"><span className="live-dot h-1.5 w-1.5 rounded-full bg-[#ff6a2b]" />Live network</div>
              <h2 className="mt-1.5 text-[20px] font-bold tracking-tight">{fmtNum(d.network.nodes.length)} sites · {fmtNum(d.network.edges.length)} active lanes</h2>
            </div>
            <div className="flex gap-4 text-[11.5px] text-white/60">
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-[#ff6a2b]" />In transit</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-red-500" />Delayed</span>
              <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 rounded bg-white/30" />Completed</span>
            </div>
          </div>
          <div className="relative"><NetworkMap nodes={d.network.nodes} edges={d.network.edges} inverted height={290} /></div>
        </section>

        <div className="grid grid-cols-2 gap-4 lg:col-span-4">
          {[
            ['Active batches', k.activeBatches, `${fmtNum(k.products)} products`, '/batches', false],
            ['In transit', k.inTransit, 'Shipments moving', '/shipments', false],
            ['Delayed', k.delayed, k.delayed ? 'Past due date' : 'All on time', '/shipments', k.delayed > 0],
            ['Flagged', k.flaggedBatches, `${k.openDefects} open case${k.openDefects === 1 ? '' : 's'}`, '/defects', k.flaggedBatches > 0],
          ].map(([label, value, hint, to, alert]) => (
            <Link key={label} to={to} className={`group flex flex-col justify-between rounded-3xl p-5 transition ${alert ? 'bg-brand-600 text-white' : 'card hover:-translate-y-0.5'}`}>
              <div className={`flex items-center justify-between text-[12.5px] font-semibold ${alert ? 'text-white/80' : 'text-zinc-500'}`}>{label}<ArrowUpRight size={15} className="opacity-50 transition group-hover:opacity-100" /></div>
              <div>
                <div className="num text-[44px] leading-none">{fmtNum(value)}</div>
                <div className={`mt-1.5 text-[12px] ${alert ? 'text-white/75' : 'text-zinc-400'}`}>{hint}</div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Panel className="lg:col-span-3" title="Network flow" sub={<>Units dispatched vs received · 14 days · <span className="num text-zinc-900">{fmtNum(moved)}</span> units moved</>}
          action={<div className="flex gap-4 text-[12px] text-zinc-500">
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: ct.accent }} />Dispatched</span>
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: ct.second }} />Received</span>
          </div>}>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={d.flow} margin={{ left: -16, right: 4, top: 6 }}>
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={ct.accent} stopOpacity={0.28} /><stop offset="100%" stopColor={ct.accent} stopOpacity={0} /></linearGradient>
                <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={ct.second} stopOpacity={0.2} /><stop offset="100%" stopColor={ct.second} stopOpacity={0} /></linearGradient>
              </defs>
              <CartesianGrid stroke={ct.grid} vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: ct.tick, fontFamily: 'IBM Plex Mono' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: ct.tick, fontFamily: 'IBM Plex Mono' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip {...ct.tooltip} />
              <Area type="monotone" dataKey="dispatched" stroke={ct.accent} strokeWidth={1.8} fill="url(#g1)" />
              <Area type="monotone" dataKey="received" stroke={ct.second} strokeWidth={1.8} fill="url(#g2)" />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Batch health" sub={`${fmtNum(totalBatches)} batches`}>
          {totalBatches === 0 ? <EmptyState icon={Boxes} title="No batches yet" /> : (
            <>
              <div className="relative">
                <ResponsiveContainer width="100%" height={150}>
                  <PieChart>
                    <Pie data={d.batchStatus} dataKey="value" innerRadius={50} outerRadius={66} paddingAngle={3} stroke="none" startAngle={90} endAngle={-270}>
                      {d.batchStatus.map((s) => <Cell key={s.name} fill={PIE[s.name]} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div><div className="num text-[28px]">{healthy}%</div><div className="text-[11px] text-zinc-500">healthy</div></div>
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                {d.batchStatus.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-[12.5px]">
                    <span className="flex items-center gap-2 text-zinc-600"><i className="h-2 w-2 rounded-sm" style={{ background: PIE[s.name] }} />{human(s.name)}</span>
                    <span className="num text-zinc-900">{s.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        <Panel className="lg:col-span-2" title="Needs attention" sub="Flagged batches and late shipments" action={<MoreLink to="/defects" />}>
          {attention === 0 ? <EmptyState icon={CheckCircle2} title="All clear" text="No flagged batches or delayed shipments." /> : (
            <div className="divide-y divide-zinc-100">
              {d.alerts.map((b) => (
                <Link key={b.id} to={`/batches/${b.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-zinc-100/70">
                  <span className={`h-8 w-1 rounded-full ${b.status === 'ON_HOLD' ? 'bg-amber-500' : 'bg-red-500'}`} />
                  <div className="min-w-0 flex-1"><div className="mono font-medium text-zinc-900">{b.batchCode}</div><div className="truncate text-[12px] text-zinc-500">{b.product.name}</div></div>
                  <Badge value={b.status} />
                </Link>
              ))}
              {d.delayed.map((s) => (
                <Link key={s.id} to={`/shipments/${s.id}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-zinc-100/70">
                  <span className="h-8 w-1 rounded-full bg-orange-500" />
                  <div className="min-w-0 flex-1"><div className="mono font-medium text-zinc-900">{s.shipmentCode}</div><div className="truncate text-[12px] text-zinc-500">Due {fmtDate(s.expectedDelivery)} · {s.destination.name}</div></div>
                  <Badge value="DELAYED" />
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Shipments" sub="By status" action={<MoreLink to="/shipments" />}>
          <ResponsiveContainer width="100%" height={190}>
            <BarChart data={d.shipmentStatus.filter((x) => x.name !== 'CANCELLED')} layout="vertical" margin={{ left: 0, right: 8 }}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="name" tickFormatter={human} width={76} tick={{ fontSize: 11.5, fill: ct.label }} axisLine={false} tickLine={false} />
              <Tooltip {...ct.tooltip} cursor={{ fill: ct.cursor }} formatter={(v) => [v, 'Shipments']} labelFormatter={human} />
              <Bar dataKey="value" fill={ct.second} radius={[0, 6, 6, 0]} barSize={12} background={{ fill: ct.grid, radius: 6 }} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Quality" sub={`${totalInsp} inspections`} action={<MoreLink to="/quality" />}>
          <div className="num mb-1 text-[40px] leading-none">{totalInsp ? Math.round((d.inspections[0].value / totalInsp) * 100) : 0}<span className="text-lg text-zinc-400">%</span></div>
          <div className="mb-5 text-[12px] text-zinc-500">first-pass rate</div>
          <div className="mb-5 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
            {d.inspections.map((x) => totalInsp > 0 && x.value > 0 && <div key={x.name} style={{ width: `${(x.value / totalInsp) * 100}%`, background: INSP[x.name] }} />)}
            {totalInsp === 0 && <div className="w-full bg-zinc-100" />}
          </div>
          <div className="space-y-2">
            {d.inspections.map((x) => (
              <div key={x.name} className="flex items-center justify-between text-[12.5px]">
                <span className="flex items-center gap-2 text-zinc-600"><i className="h-2 w-2 rounded-sm" style={{ background: INSP[x.name] }} />{human(x.name)}</span>
                <span className="num text-zinc-900">{x.value}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Activity" sub="Latest recorded supply chain events">
        {d.recent.length === 0 ? <EmptyState icon={Package} title="No activity yet" text="Create a batch to start recording supply chain events." /> : (
          <ol className="-mx-5 divide-y divide-zinc-100">
            {d.recent.map((m) => (
              <li key={m.id} className="grid grid-cols-[110px_160px_1fr_auto] items-center gap-4 px-5 py-2.5 text-[13px]">
                <span className="num text-[12px] text-zinc-400">{timeAgo(m.timestamp)}</span>
                <Link to={`/batches/${m.batch.id}`} className="mono font-medium text-zinc-900 hover:underline">{m.batch.batchCode}</Link>
                <span className="truncate text-zinc-500"><span className="font-medium text-zinc-700">{human(m.eventType)}</span> · {fmtNum(m.quantity)} units {m.fromLocation ? `${m.fromLocation.name} → ` : ''}{m.toLocation?.name}</span>
                <span className="text-[12px] text-zinc-400">{m.user.name}</span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}
