import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Boxes } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Modal, ModalFooter, Field, FormError, Badge, EmptyState, fmtDate, fmtNum, useToast } from '@/components/ui';

const empty = { productId: '', quantity: '', productionDate: new Date().toISOString().slice(0, 10), expiryDate: '', manufacturedAtId: '', notes: '' };
const STATUSES = ['ACTIVE', 'ON_HOLD', 'DEFECTIVE', 'RECALLED'];

export default function Batches() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading } = useApi('/batches', { search, status: status || undefined });
  const { data: products } = useApi(open ? '/products' : null);
  const { data: factories } = useApi(open ? '/locations' : null, { type: 'FACTORY' });
  const canCreate = hasRole('ADMIN', 'PRODUCTION_MANAGER');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = { ...form, quantity: Number(form.quantity), expiryDate: form.expiryDate || undefined, notes: form.notes || undefined };
      const { data } = await api.post('/batches', body);
      toast(`Batch ${data.batchCode} created`); setOpen(false); setForm(empty); nav(`/batches/${data.id}`);
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader title="Batches" description="Every production batch, its status and where its stock currently sits."
        action={canCreate && <button className="btn" onClick={() => { setError(''); setOpen(true); }}><Plus size={15} />New batch</button>} />

      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/batches/${r.id}`)}
        toolbar={<>
          <div className="relative w-72"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-8" placeholder="Search Batch ID" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {['', ...STATUSES].map((s) => (
              <button key={s || 'all'} onClick={() => setStatus(s)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${status === s ? 'border-zinc-900 bg-zinc-900 text-zinc-50' : 'border-zinc-200 bg-surface text-zinc-600 hover:border-zinc-300'}`}>
                {s ? s.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : 'All'}
              </button>
            ))}
          </div>
        </>}
        empty={<EmptyState icon={Boxes} title="No batches found" text="Create a production batch to start tracing it through your supply chain." />}
        columns={[
          { key: 'batchCode', label: 'Batch ID', render: (r) => <span className="mono font-medium text-zinc-900">{r.batchCode}</span> },
          { key: 'product', label: 'Product', render: (r) => <div><div className="text-zinc-900">{r.product.name}</div><div className="mono text-[11px] text-zinc-400">{r.product.sku}</div></div> },
          { key: 'factory', label: 'Factory', render: (r) => r.manufacturedAt.name },
          { key: 'quantity', label: 'Quantity', align: 'right', render: (r) => fmtNum(r.quantity) },
          { key: 'productionDate', label: 'Produced', render: (r) => fmtDate(r.productionDate) },
          { key: 'expiryDate', label: 'Expiry', render: (r) => fmtDate(r.expiryDate) },
          { key: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
        ]} />

      <Modal open={open} title="New batch" description="A unique Batch ID is generated automatically." onClose={() => setOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <FormError error={error} />
          <Field label="Product">
            <select className="input" required value={form.productId} onChange={set('productId')}>
              <option value="">Select a product…</option>{(products || []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
            </select>
          </Field>
          <Field label="Manufactured at" hint={factories?.length === 0 ? 'No factory locations yet — add one under Locations first.' : undefined}>
            <select className="input" required value={form.manufacturedAtId} onChange={set('manufacturedAtId')}>
              <option value="">Select a factory…</option>{(factories || []).filter((l) => l.isActive).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Quantity (units)"><input className="input" type="number" min="1" required value={form.quantity} onChange={set('quantity')} placeholder="5000" /></Field>
            <Field label="Production date"><input className="input" type="date" required value={form.productionDate} onChange={set('productionDate')} /></Field>
            <Field label="Expiry date"><input className="input" type="date" min={form.productionDate} value={form.expiryDate} onChange={set('expiryDate')} /></Field>
          </div>
          <Field label="Production notes"><textarea rows={2} className="input" value={form.notes} onChange={set('notes')} placeholder="Line number, shift, raw material lot…" /></Field>
          <ModalFooter onCancel={() => setOpen(false)} busy={busy} submitLabel="Create batch" />
        </form>
      </Modal>
    </div>
  );
}
