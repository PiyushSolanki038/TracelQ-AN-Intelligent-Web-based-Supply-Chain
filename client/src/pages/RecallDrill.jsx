import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Siren, Timer, Boxes, Warehouse, Truck, Store, Save, Printer } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { PageHeader, PageLoader, EmptyState, StatCard, Badge, CodeLink, useToast, fmtNum, Spinner } from '@/components/ui';

// Mock recall: "if this batch were bad, where is every affected unit right now?"
export default function RecallDrill() {
  const { id } = useParams();
  const toast = useToast();
  const { data: d, loading, error } = useApi(`/recall/simulate/${id}`);
  const [saving, setSaving] = useState(false);

  async function record() {
    setSaving(true);
    try { await api.post(`/recall/simulate/${id}/record`); toast('Drill saved to the audit log'); } catch (e) { toast(errMsg(e), 'error'); }
    setSaving(false);
  }

  if (loading) return <PageLoader />;
  if (error || !d) return <div className="card"><EmptyState title="Could not run the drill" text={error} /></div>;
  const code = Object.fromEntries(d.batches.map((b) => [b.id, b.batchCode]));
  const secs = (d.tookMs / 1000).toFixed(2);

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Batches', to: '/batches' }, { label: d.start.batchCode, to: `/batches/${d.start.id}` }, { label: 'Mock recall' }]}
        title={<span className="flex items-center gap-2"><Siren size={22} className="text-red-600" />Mock recall drill</span>}
        description={`If ${d.start.batchCode} (${d.start.product}) were unsafe, this is everything that would need to be recalled. Nothing has been changed.`}
        action={<div className="no-print flex gap-2">
          <button className="btn-ghost" onClick={() => window.print()}><Printer size={14} />PDF</button>
          <button className="btn" onClick={record} disabled={saving}>{saving ? <Spinner size={14} /> : <Save size={14} />}Save drill result</button>
        </div>} />

      <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-[14px] font-semibold text-emerald-800">
        Found every affected unit in {secs} seconds — across {d.totals.batches} batch{d.totals.batches > 1 ? 'es' : ''} and {d.totals.sites} site{d.totals.sites === 1 ? '' : 's'}.
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Time to trace" value={`${secs}s`} icon={Timer} hint="Industry target: under 4 hours" />
        <StatCard label="Affected batches" value={fmtNum(d.totals.batches)} icon={Boxes} hint="Incl. products made from it" />
        <StatCard label="Units in stock" value={fmtNum(d.totals.unitsInStock)} icon={Warehouse} hint="Can be held now" />
        <StatCard label="Units on the road" value={fmtNum(d.totals.unitsInTransit)} icon={Truck} hint="Stop these shipments" />
        <StatCard label="Units delivered" value={fmtNum(d.totals.unitsDelivered)} icon={Store} hint="Notify these sites" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Affected batches">
          {d.batches.map((b) => (
            <Row key={b.id}>
              <span style={{ paddingLeft: b.level * 18 }} className="flex items-center gap-2">
                {b.level > 0 && <span className="text-zinc-300">↳</span>}
                <CodeLink to={`/batches/${b.id}`}>{b.batchCode}</CodeLink>
                <span className="text-zinc-500">{b.product.name}</span>
              </span>
              <Badge value={b.status} />
            </Row>
          ))}
        </Section>

        <Section title="In stock — hold these" empty="No units in stock.">
          {d.inStock.map((s, i) => (
            <Row key={i}><span><b>{s.location.name}</b> <span className="text-zinc-500">· {code[s.batchId]}</span></span><span className="font-semibold">{fmtNum(s.quantity)}</span></Row>
          ))}
        </Section>

        <Section title="On the road — stop these shipments" empty="Nothing in transit.">
          {d.inTransit.map((s, i) => (
            <Row key={i}><span><CodeLink to={`/shipments/${s.shipment.id}`}>{s.shipment.shipmentCode}</CodeLink> <span className="text-zinc-500">→ {s.shipment.destination?.name} · {code[s.batchId]}</span></span><span className="font-semibold">{fmtNum(s.quantity)}</span></Row>
          ))}
        </Section>

        <Section title="Already delivered — notify these sites" empty="Nothing delivered yet.">
          {d.delivered.map((s, i) => (
            <Row key={i}><span><b>{s.shipment.destination?.name}</b> <span className="text-zinc-500">· {s.shipment.shipmentCode} · {code[s.batchId]}</span></span><span className="font-semibold">{fmtNum(s.quantity)}</span></Row>
          ))}
        </Section>
      </div>

      <p className="no-print mt-6 text-[12px] text-zinc-500">
        To start a real recall, open the batch and use <Link className="underline" to={`/batches/${d.start.id}`}>Open defect</Link>.
      </p>
    </div>
  );
}

function Section({ title, empty, children }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div className="card">
      <div className="card-title mb-3">{title}</div>
      {has ? <div className="divide-y divide-zinc-100">{children}</div> : <p className="py-4 text-center text-[13px] text-zinc-400">{empty}</p>}
    </div>
  );
}
const Row = ({ children }) => <div className="flex items-center justify-between gap-3 py-2.5 text-[13px]">{children}</div>;
