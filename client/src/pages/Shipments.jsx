import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Trash2, Search, Truck, ArrowRight } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Modal, ModalFooter, Field, FormError, Badge, EmptyState, fmtDate, fmtNum, useToast } from '@/components/ui';

const STATUSES = ['PLANNED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'DELAYED', 'CANCELLED'];
const emptyForm = { sourceId: '', destinationId: '', carrier: '', reference: '', expectedDelivery: '', items: [{ batchId: '', quantity: '' }] };

export default function Shipments() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [stock, setStock] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading } = useApi('/shipments', { search, status: status || undefined });
  const { data: locations } = useApi(open ? '/locations' : null);
  const canCreate = hasRole('ADMIN', 'WAREHOUSE_MANAGER', 'PRODUCTION_MANAGER', 'DISTRIBUTOR');

  useEffect(() => {
    if (!form.sourceId) return setStock([]);
    api.get(`/locations/${form.sourceId}/stock`).then((r) => setStock(r.data));
    setForm((f) => ({ ...f, items: [{ batchId: '', quantity: '' }] }));
  }, [form.sourceId]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setItem = (i, k, v) => setForm({ ...form, items: form.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) });
  const avail = (batchId) => stock.find((s) => s.batchId === batchId)?.quantity;
  const active = (locations || []).filter((l) => l.isActive);
  const over = (it) => it.batchId && Number(it.quantity) > (avail(it.batchId) || 0);
  const invalid = form.items.some(over);

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const { data } = await api.post('/shipments', {
        sourceId: form.sourceId, destinationId: form.destinationId,
        carrier: form.carrier || undefined, reference: form.reference || undefined, expectedDelivery: form.expectedDelivery || undefined,
        items: form.items.map((it) => ({ batchId: it.batchId, quantity: Number(it.quantity) })),
      });
      toast(`Shipment ${data.shipmentCode} planned`); setOpen(false); setForm(emptyForm); nav(`/shipments/${data.id}`);
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader title="Shipments" description="Plan, dispatch and confirm the movement of batches between locations."
        action={canCreate && <button className="btn" onClick={() => { setError(''); setOpen(true); }}><Plus size={15} />New shipment</button>} />

      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/shipments/${r.id}`)}
        toolbar={<>
          <div className="relative w-64"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-8" placeholder="Search shipment ID" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="input ml-auto w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </>}
        empty={<EmptyState icon={Truck} title="No shipments found" text="Create a shipment to move batch stock between locations." />}
        columns={[
          { key: 'shipmentCode', label: 'Shipment', render: (r) => <span className="mono font-medium text-zinc-900">{r.shipmentCode}</span> },
          { key: 'route', label: 'Route', render: (r) => <span className="flex items-center gap-2">{r.source.name}<ArrowRight size={12} className="text-zinc-400" />{r.destination.name}</span> },
          { key: 'items', label: 'Units', align: 'right', render: (r) => fmtNum(r.items.reduce((a, i) => a + i.quantity, 0)) },
          { key: 'carrier', label: 'Carrier' },
          { key: 'expectedDelivery', label: 'Expected', render: (r) => {
            const late = r.expectedDelivery && new Date(r.expectedDelivery) < new Date() && ['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(r.status);
            return <span className={late ? 'font-medium text-orange-600' : ''}>{fmtDate(r.expectedDelivery)}</span>; } },
          { key: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
        ]} />

      <Modal open={open} width="max-w-2xl" title="New shipment" description="Quantities are validated against recorded stock at the source location." onClose={() => setOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <FormError error={error} />
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-3">
            <Field label="From"><select className="input" required value={form.sourceId} onChange={set('sourceId')}>
              <option value="">Source location…</option>{active.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
            <ArrowRight size={16} className="mb-2.5 text-zinc-400" />
            <Field label="To"><select className="input" required value={form.destinationId} onChange={set('destinationId')}>
              <option value="">Destination…</option>{active.filter((l) => l.id !== form.sourceId).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
          </div>

          <Field group label="Batches">
            <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50/50 p-3">
              {!form.sourceId && <div className="text-[13px] text-zinc-400">Select a source location to see available stock.</div>}
              {form.sourceId && stock.length === 0 && <div className="text-[13px] text-zinc-400">No shippable (active) stock at this location.</div>}
              {form.sourceId && stock.length > 0 && form.items.map((it, i) => (
                <div key={i} className="flex items-start gap-2">
                  <select className="input" required value={it.batchId} onChange={(e) => setItem(i, 'batchId', e.target.value)}>
                    <option value="">Select batch…</option>
                    {stock.filter((s) => s.batchId === it.batchId || !form.items.some((x) => x.batchId === s.batchId)).map((s) =>
                      <option key={s.batchId} value={s.batchId}>{s.batch.batchCode} · {s.batch.product.name} · {fmtNum(s.quantity)} available</option>)}
                  </select>
                  <div className="w-36">
                    <input className={`input ${over(it) ? 'input-error' : ''}`} type="number" min="1" required placeholder="Qty" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} />
                    {over(it) && <p className="mt-1 text-[11px] font-medium text-red-600">Only {fmtNum(avail(it.batchId))} available</p>}
                  </div>
                  <button type="button" disabled={form.items.length === 1} className="btn-ghost px-2.5" onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
                </div>
              ))}
              {form.sourceId && stock.length > form.items.length && (
                <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setForm({ ...form, items: [...form.items, { batchId: '', quantity: '' }] })}>+ Add another batch</button>
              )}
            </div>
          </Field>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Carrier"><input className="input" value={form.carrier} onChange={set('carrier')} placeholder="BlueDart" /></Field>
            <Field label="Reference / LR no."><input className="input" value={form.reference} onChange={set('reference')} /></Field>
            <Field label="Expected delivery"><input className="input" type="date" value={form.expectedDelivery} onChange={set('expectedDelivery')} /></Field>
          </div>
          <ModalFooter onCancel={() => setOpen(false)} busy={busy || invalid} submitLabel="Create shipment" />
        </form>
      </Modal>
    </div>
  );
}
