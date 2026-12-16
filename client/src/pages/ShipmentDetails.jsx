import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Truck, PackageCheck, Clock, XCircle, ArrowRight, Send, AlertTriangle } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, Badge, DataTable, KV, Modal, ModalFooter, Field, FormError, PageLoader, CodeLink, fmtDate, fmtDateTime, fmtNum, useToast, useConfirm } from '@/components/ui';
import Timeline from '@/components/Timeline';
import RouteMap from '@/components/RouteMap';

const ACTION = {
  DISPATCHED: { label: 'Dispatch shipment', icon: Send, cls: 'btn', msg: 'Stock will be removed from the source location and the batches will show as in transit.' },
  IN_TRANSIT: { label: 'Mark in transit', icon: Truck, cls: 'btn-ghost', msg: 'Record that the shipment is on its way.' },
  DELIVERED: { label: 'Confirm receipt', icon: PackageCheck, cls: 'btn' },
  DELAYED: { label: 'Report delay', icon: Clock, cls: 'btn-ghost', msg: 'The shipment will be flagged as delayed on the dashboard and in alerts.' },
  CANCELLED: { label: 'Cancel shipment', icon: XCircle, cls: 'btn-ghost', msg: 'The planned shipment will be cancelled. No stock has moved yet.', danger: true },
};
const STEPS = ['PLANNED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED'];

export default function ShipmentDetails() {
  const { id } = useParams();
  const toast = useToast();
  const confirm = useConfirm();
  const { hasRole } = useAuth();
  const { data: s, loading, reload } = useApi(`/shipments/${id}`);
  const [busy, setBusy] = useState(false);
  const [receive, setReceive] = useState(null);
  const [error, setError] = useState('');
  if (loading || !s) return <PageLoader />;

  async function change(status) {
    if (status === 'DELIVERED') {
      setError('');
      setReceive({ note: '', items: Object.fromEntries(s.items.map((it) => [it.id, it.quantity])) });
      return;
    }
    const A = ACTION[status];
    if (!(await confirm({ title: `${A.label}?`, message: A.msg, confirmLabel: A.label, danger: A.danger }))) return;
    setBusy(true);
    try { await api.patch(`/shipments/${id}/status`, { status }); toast(`Shipment ${status.replace('_', ' ').toLowerCase()}`); await reload(); }
    catch (e) { toast(errMsg(e), 'error'); }
    setBusy(false);
  }

  async function submitReceipt(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.patch(`/shipments/${id}/status`, {
        status: 'DELIVERED', note: receive.note || undefined,
        received: Object.entries(receive.items).map(([itemId, q]) => ({ itemId, receivedQuantity: Number(q) })),
      });
      toast(short > 0 ? `Receipt confirmed with ${fmtNum(short)} units short` : 'Receipt confirmed'); setReceive(null); await reload();
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }

  const canAct = hasRole('ADMIN', 'WAREHOUSE_MANAGER', 'PRODUCTION_MANAGER', 'DISTRIBUTOR');
  const stepStatus = s.status === 'DELAYED' ? 'IN_TRANSIT' : s.status;
  const cur = STEPS.indexOf(stepStatus);
  const total = s.items.reduce((a, i) => a + i.quantity, 0);
  const receivedTotal = s.items.reduce((a, i) => a + (i.receivedQuantity ?? 0), 0);
  const timeline = s.movements.map((m) => ({ kind: 'movement', at: m.timestamp, ...m }));
  const short = receive ? s.items.reduce((a, it) => a + Math.max(0, it.quantity - Number(receive.items[it.id] || 0)), 0) : 0;
  const late = s.expectedDelivery && new Date(s.expectedDelivery) < new Date() && ['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(s.status);

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Shipments', to: '/shipments' }, { label: s.shipmentCode }]}
        title={<span className="flex items-center gap-3"><span className="mono text-[22px]">{s.shipmentCode}</span><Badge value={s.status} /></span>}
        description={<span className="flex items-center gap-2">{s.source.name}<ArrowRight size={13} />{s.destination.name}</span>}
        action={canAct && s.allowedNext.map((st) => { const A = ACTION[st]; return (
          <button key={st} disabled={busy} onClick={() => change(st)} className={A.cls}><A.icon size={14} />{A.label}</button>); })} />

      {late && <div className="mb-6 flex items-center gap-3 rounded-xl border border-orange-100 bg-orange-50 px-4 py-3 text-[13px] text-orange-700"><Clock size={16} />Expected on {fmtDate(s.expectedDelivery)} — this shipment is overdue.</div>}
      {s.discrepancyNote && <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800"><AlertTriangle size={16} />Receipt discrepancy: {s.discrepancyNote}</div>}

      {s.status !== 'CANCELLED' && (
        <div className="card mb-6">
          <div className="flex items-center">
            {STEPS.map((st, i) => (
              <div key={st} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <div className={`grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-semibold transition ${i < cur || s.status === 'DELIVERED' ? 'border-brand-600 bg-brand-600 text-on-brand' : i === cur ? (s.status === 'DELAYED' ? 'border-orange-600 bg-surface text-orange-600' : 'border-brand-600 bg-surface text-brand-600') : 'border-zinc-200 bg-surface text-zinc-400'}`}>
                    {i < cur || s.status === 'DELIVERED' ? <Check size={14} strokeWidth={3} /> : i + 1}
                  </div>
                  <div className={`text-xs font-medium ${i <= cur ? 'text-zinc-900' : 'text-zinc-400'}`}>{st === 'IN_TRANSIT' && s.status === 'DELAYED' ? 'Delayed' : st.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</div>
                </div>
                {i < STEPS.length - 1 && <div className={`mx-2 mb-5 h-0.5 flex-1 rounded ${i < cur ? 'bg-brand-600' : 'bg-zinc-200'}`} />}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <KV items={[
            ['Source', s.source.name], ['Destination', s.destination.name],
            ['Units', s.status === 'DELIVERED' ? `${fmtNum(receivedTotal)} received / ${fmtNum(total)} sent` : fmtNum(total)],
            ['Carrier', s.carrier], ['Reference', s.reference], ['Expected delivery', fmtDate(s.expectedDelivery)],
            ['Created', fmtDateTime(s.createdAt)], ['Dispatched', fmtDateTime(s.dispatchDate)], ['Delivered', fmtDateTime(s.deliveredAt)],
          ]} />
        </div>
        <div className="card">
          <div className="mb-4 card-title">Shipment events</div>
          <Timeline items={timeline} />
        </div>
      </div>

      <div className="card mb-6">
        <div className="mb-4 card-title">Route</div>
        <RouteMap stops={[s.source, s.destination]} height={300} highlightLast={['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(s.status)} />
      </div>

      <h2 className="mb-3 text-sm font-semibold">Batches in this shipment</h2>
      <DataTable rows={s.items} columns={[
        { key: 'batch', label: 'Batch ID', render: (it) => <CodeLink to={`/batches/${it.batchId}`}>{it.batch.batchCode}</CodeLink> },
        { key: 'product', label: 'Product', render: (it) => it.batch.product.name },
        { key: 'status', label: 'Batch status', render: (it) => <Badge value={it.batch.status} /> },
        { key: 'quantity', label: 'Sent', align: 'right', render: (it) => fmtNum(it.quantity) },
        { key: 'received', label: 'Received', align: 'right', render: (it) => it.receivedQuantity == null ? '—' :
          <span className={it.receivedQuantity < it.quantity ? 'font-medium text-amber-700' : ''}>{fmtNum(it.receivedQuantity)}</span> },
      ]} />

      <Modal open={!!receive} onClose={() => setReceive(null)} width="max-w-xl" title="Confirm receipt" description={`Count what arrived at ${s.destination.name}. Any shortfall is recorded as a discrepancy.`}>
        {receive && (
          <form onSubmit={submitReceipt} className="space-y-4">
            <FormError error={error} />
            <div className="overflow-hidden rounded-lg border border-zinc-200">
              <table className="w-full text-[13px]">
                <thead className="bg-zinc-50"><tr>{['Batch', 'Sent', 'Received'].map((h) => <th key={h} className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{h}</th>)}</tr></thead>
                <tbody>
                  {s.items.map((it) => (
                    <tr key={it.id} className="border-t border-zinc-100">
                      <td className="mono px-3 py-2">{it.batch.batchCode}</td>
                      <td className="px-3 py-2 tabular-nums">{fmtNum(it.quantity)}</td>
                      <td className="px-3 py-2"><input className="input w-32" type="number" min="0" max={it.quantity} required value={receive.items[it.id]}
                        onChange={(e) => setReceive({ ...receive, items: { ...receive.items, [it.id]: e.target.value } })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {short > 0 && <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">{fmtNum(short)} units short — they will be written off as lost/damaged in transit.</div>}
            <Field label={short > 0 ? 'What happened? (required)' : 'Note (optional)'}>
              <input className="input" required={short > 0} value={receive.note} onChange={(e) => setReceive({ ...receive, note: e.target.value })} placeholder={short > 0 ? 'e.g. 3 cartons crushed, photos taken' : 'Received in good condition'} />
            </Field>
            <ModalFooter onCancel={() => setReceive(null)} busy={busy} submitLabel="Confirm receipt" />
          </form>
        )}
      </Modal>
    </div>
  );
}
