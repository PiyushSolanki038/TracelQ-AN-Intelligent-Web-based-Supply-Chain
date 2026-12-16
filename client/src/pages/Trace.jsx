import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ScanSearch, ArrowRight, Info, MapPin, Printer } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { PageHeader, Badge, KV, EmptyState, Spinner, fmtDate, fmtNum } from '@/components/ui';
import Timeline from '@/components/Timeline';
import { TYPE_ICON } from './Locations';
import NetworkMap from '@/components/NetworkMap';
import RouteMap from '@/components/RouteMap';
import { Segmented } from '@/components/ui';

export default function Trace() {
  const [params, setParams] = useSearchParams();
  const code = params.get('code') || '';
  const [input, setInput] = useState(code);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState('map');

  useEffect(() => {
    setInput(code);
    if (!code) { setData(null); return; }
    setLoading(true); setError('');
    let live = true;
    setData(null);
    api.get(`/trace/${encodeURIComponent(code)}`).then((r) => { if (live) setData(r.data); }).catch((e) => { if (live) { setData(null); setError(errMsg(e)); } }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [code]);

  const submit = (e) => { e.preventDefault(); if (input.trim()) setParams({ code: input.trim().toUpperCase() }); };
  const stockAt = (locId) => data?.currentStock.find((s) => s.locationId === locId)?.quantity;

  return (
    <div>
      <PageHeader title="Traceability Explorer" description="Search a Batch ID to reconstruct its complete recorded journey."
        action={data && <button className="btn-ghost no-print" onClick={() => window.print()}><Printer size={14} />Print trace report</button>} />
      <div className="mb-4 hidden print:block text-xs">Traceability report · generated {new Date().toLocaleString('en-IN')} · TraceIQ</div>
      <form onSubmit={submit} className="card no-print mb-6 flex gap-3 p-4">
        <div className="relative flex-1">
          <ScanSearch size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input className="input mono py-3 pl-11 text-[15px] uppercase" placeholder="TRQ-BAT-2026-001" value={input} onChange={(e) => setInput(e.target.value)} />
        </div>
        <button className="btn px-6">Trace batch</button>
      </form>

      {loading && <div className="flex justify-center py-16"><Spinner size={24} /></div>}
      {!loading && error && <div className="card"><EmptyState icon={ScanSearch} title="Batch not found" text={`${error}. Check the ID and try again.`} /></div>}
      {!loading && !data && !error && <div className="card"><EmptyState icon={ScanSearch} title="Enter a Batch ID" text="You will see where the batch was produced, every location it moved through, inspections, and any defect cases." /></div>}

      {!loading && data && (
        <div className="animate-in space-y-6">
          <div className="card">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link to={`/batches/${data.batch.id}`} className="mono text-lg font-semibold hover:text-brand-600">{data.batch.batchCode}</Link>
                <div className="text-[13px] text-zinc-500">{data.batch.product.name} · {data.batch.product.sku}</div>
              </div>
              <Badge value={data.batch.status} />
            </div>
            <KV cols={4} items={[
              ['Manufactured at', data.batch.manufacturedAt.name], ['Production date', fmtDate(data.batch.productionDate)],
              ['Expiry date', fmtDate(data.batch.expiryDate)], ['Initial quantity', fmtNum(data.batch.quantity)],
            ]} />
          </div>

          <div className="card">
            <div className="mb-1 card-title">Recorded supply chain path</div>
            <div className="mb-6 text-xs text-zinc-500">Locations this batch reached, in order, with units currently recorded at each.</div>
            <div className="mb-4 -mt-2 flex justify-end"><Segmented value={view} onChange={setView} options={[{ value: 'map', label: 'Map' }, { value: 'flow', label: 'Flow' }]} /></div>
            {view === 'map' ? (
              <RouteMap stops={data.path.map((l) => ({ ...l, stock: stockAt(l.id) || 0 }))} />
            ) : (
              <div className="rounded-2xl bg-[#141311] px-6 pb-10 pt-6">
                <NetworkMap layout="path" inverted height={170}
                  nodes={data.path.map((l) => ({ ...l, stock: stockAt(l.id) || 0 }))}
                  edges={data.path.slice(1).map((l, i) => ({ from: data.path[i].id, to: l.id, live: 0 }))} />
              </div>
            )}
            <p className="mt-3 text-[11.5px] text-zinc-400">{data.path.length === 1
              ? `This batch has not been shipped yet — all recorded stock is still at ${data.path[0].name}.`
              : 'Numbers show the order the batch reached each site. Lines show the recorded sequence, not the actual road route.'}</p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <div className="mb-5 card-title">Chronological history</div>
              <Timeline items={data.timeline} />
            </div>
            <div className="space-y-6">
              <div className="card">
                <div className="mb-3 card-title">Current recorded stock</div>
                {data.currentStock.length === 0 && <div className="text-[13px] text-zinc-400">No stock on hand at any location.</div>}
                {data.currentStock.map((s) => (
                  <div key={s.id} className="flex items-center justify-between border-b border-zinc-50 py-2 text-[13px] last:border-0">
                    <span className="flex items-center gap-2"><MapPin size={13} className="text-zinc-400" />{s.location.name}</span><b className="tabular-nums">{fmtNum(s.quantity)}</b>
                  </div>
                ))}
              </div>
              <div className="flex gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
                <Info size={15} className="mt-0.5 shrink-0 text-zinc-400" />
                Traceability is built from movement and shipment records entered in TraceIQ. Products moved without a record cannot be traced.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
