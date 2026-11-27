import { Link } from 'react-router-dom';
import { ArrowRight, Plus, PackageCheck, Send, ClipboardCheck, PauseCircle, ShieldAlert, Boxes, Users, ScrollText, MapPin } from 'lucide-react';
import { useApi } from '@/lib/api';
import { ROLES } from '@/lib/roles';
import { Badge, fmtDate, fmtNum, timeAgo, human } from './ui';

/* "Your work today" — a different workspace for each role, shown at the top of the dashboard */
const List = ({ title, icon: Icon, empty, items, render, to, count }) => (
  <div className="flex flex-col rounded-2xl bg-surface p-5 ring-1 ring-zinc-200/70">
    <div className="mb-3 flex items-center justify-between">
      <div className="flex items-center gap-2 text-[13px] font-bold"><Icon size={15} className="text-zinc-400" />{title}
        <span className="rounded-full bg-zinc-100 px-2 text-[11px] font-semibold text-zinc-600">{count ?? items?.length ?? 0}</span></div>
      {to && <Link to={to} className="text-zinc-400 hover:text-zinc-900"><ArrowRight size={15} /></Link>}
    </div>
    {!items?.length ? <div className="flex flex-1 items-center py-4 text-[12.5px] text-zinc-400">{empty}</div> : (
      <div className="-mx-2 divide-y divide-zinc-100">{items.map(render)}</div>
    )}
  </div>
);
const Row = ({ to, code, sub, right }) => (
  <Link to={to} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-zinc-50">
    <div className="min-w-0 flex-1"><div className="mono truncate font-semibold">{code}</div><div className="truncate text-[12px] text-zinc-500">{sub}</div></div>
    {right}
  </Link>
);
const shipRow = (s) => <Row key={s.id} to={`/shipments/${s.id}`} code={s.shipmentCode}
  sub={`${s.source.name} → ${s.destination.name} · ${fmtNum(s.items.reduce((a, i) => a + i.quantity, 0))} units`} right={<Badge value={s.status} />} />;
const batchRow = (b) => <Row key={b.id} to={`/batches/${b.id}`} code={b.batchCode} sub={`${b.product.name} · ${fmtDate(b.createdAt || b.productionDate)}`} right={<Badge value={b.status} />} />;

export default function RoleWorkspace({ user }) {
  const { data: d } = useApi('/dashboard/my');
  const role = ROLES[user.role] || ROLES.ADMIN;
  if (!d) return <div className="skeleton h-56 rounded-3xl" />;

  const cta = {
    PRODUCTION_MANAGER: <Link to="/batches" className="btn"><Plus size={14} />New batch</Link>,
    WAREHOUSE_MANAGER: <Link to="/shipments" className="btn"><Send size={14} />New shipment</Link>,
    DISTRIBUTOR: <Link to="/shipments" className="btn"><Send size={14} />New shipment</Link>,
    QUALITY_INSPECTOR: <Link to="/quality" className="btn"><ClipboardCheck size={14} />New inspection</Link>,
    ADMIN: <Link to="/users" className="btn"><Users size={14} />Manage users</Link>,
  }[user.role];

  return (
    <section className="rounded-3xl p-1.5" style={{ background: `${role.color}14` }}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-3">
        <div className="flex items-center gap-3">
          <span className="rounded-full px-3 py-1 text-[11.5px] font-bold text-white" style={{ background: role.color }}>{role.label}</span>
          {d.location && <span className="flex items-center gap-1 text-[12.5px] font-semibold text-zinc-600"><MapPin size={13} />{d.location.name}</span>}
          <span className="text-[13px] text-zinc-500">{role.tagline}</span>
        </div>
        {cta}
      </div>
      <div className="grid gap-1.5 md:grid-cols-3">
        {user.role === 'PRODUCTION_MANAGER' && <>
          <List title="My recent batches" icon={Boxes} items={d.myBatches} empty="You have not created any batches yet." render={batchRow} to="/batches" />
          <List title="Waiting for inspection" icon={ClipboardCheck} items={d.awaitingInspection} empty="Every active batch has been inspected." render={batchRow} />
          <List title="Planned from factories" icon={Send} items={d.toDispatch} empty="No planned factory shipments." render={shipRow} to="/shipments" />
        </>}
        {(user.role === 'WAREHOUSE_MANAGER' || user.role === 'DISTRIBUTOR') && <>
          <List title="Incoming — to receive" icon={PackageCheck} items={d.incoming} empty="Nothing on the way to you." render={shipRow} to="/shipments" />
          <List title="Planned — to dispatch" icon={Send} items={d.toDispatch} empty="No shipments waiting to leave." render={shipRow} to="/shipments" />
          <List title={d.location ? 'Stock at your site' : 'Stock on hand'} icon={Boxes} items={d.stock} empty="No stock recorded here."
            render={(s) => <Row key={s.id} to={`/batches/${s.batchId}`} code={s.batch.batchCode} sub={`${s.batch.product.name}${d.location ? '' : ` · ${s.location.name}`}`}
              right={<span className="num text-[15px]">{fmtNum(s.quantity)}</span>} />} />
        </>}
        {user.role === 'QUALITY_INSPECTOR' && <>
          <List title="Waiting for inspection" icon={ClipboardCheck} items={d.awaitingInspection} empty="Nothing waiting — all batches inspected." render={batchRow} />
          <List title="On hold" icon={PauseCircle} items={d.onHold} empty="No batches on hold." render={batchRow} to="/batches" />
          <List title="Open defect cases" icon={ShieldAlert} items={d.openDefects} empty="No open defect cases." to="/defects"
            render={(c) => <Row key={c.id} to={`/defects/${c.id}`} code={c.caseCode} sub={`${c.batch.batchCode} · ${c._count.actions} action(s)`} right={<Badge value={c.severity} />} />} />
        </>}
        {user.role === 'ADMIN' && d.setup && Object.values(d.setup).some((v) => v === 0) && (
          <div className="rounded-2xl bg-surface p-5 ring-1 ring-zinc-200/70 md:col-span-3">
            <div className="mb-1 text-[15px] font-bold">Set up {user.company?.name || 'your workspace'}</div>
            <div className="mb-4 text-[12.5px] text-zinc-500">{[d.setup.locations, d.setup.products, d.setup.employees, d.setup.batches, d.setup.shipments].filter((v) => v > 0).length} of 5 steps done</div>
            <div className="grid gap-2 md:grid-cols-5">
              {[
                ['Add a factory or warehouse', d.setup.locations, '/locations'],
                ['Add your first product', d.setup.products, '/products'],
                ['Add an employee', d.setup.employees, '/users'],
                ['Create a batch', d.setup.batches, '/batches'],
                ['Ship it to another site', d.setup.shipments, '/shipments'],
              ].map(([t, n, to], i) => (
                <Link key={t} to={to} className={`group flex items-start gap-3 rounded-xl p-3 ring-1 transition ${n > 0 ? 'ring-emerald-600/20 bg-emerald-50' : 'ring-zinc-200 hover:ring-zinc-400'}`}>
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${n > 0 ? 'bg-emerald-600 text-white' : 'bg-zinc-100 text-zinc-500'}`}>{n > 0 ? '✓' : i + 1}</span>
                  <span className={`text-[12.5px] font-semibold leading-snug ${n > 0 ? 'text-emerald-700 line-through decoration-emerald-600/40' : 'text-zinc-800'}`}>{t}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        {user.role === 'ADMIN' && <>
          <List title="Team by role" icon={Users} items={d.usersByRole} count={d.usersByRole.reduce((a, x) => a + x._count, 0)} empty="No users yet." to="/users"
            render={(x) => <div key={x.role} className="flex items-center justify-between px-2 py-2 text-[13px]"><span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: ROLES[x.role]?.color }} />{ROLES[x.role]?.label || human(x.role)}</span><span className="num">{x._count}</span></div>} />
          <div className="md:col-span-2">
            <List title="Latest changes" icon={ScrollText} items={d.recentAudit} empty="No activity recorded yet." to="/audit"
              render={(a) => <div key={a.id} className="flex items-center gap-3 px-2 py-2 text-[13px]"><Badge value={a.action} tone="zinc" /><span className="flex-1 truncate">{a.user?.name || 'System'} · {a.entityType}</span><span className="text-[12px] text-zinc-400">{timeAgo(a.timestamp)}</span></div>} />
          </div>
        </>}
      </div>
    </section>
  );
}
