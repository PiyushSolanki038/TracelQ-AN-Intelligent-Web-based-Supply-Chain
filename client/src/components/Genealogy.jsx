import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GitBranch, Plus, X, ArrowDown } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Badge, Modal, ModalFooter, Field, FormError, useToast } from '@/components/ui';

const Chip = ({ b, onRemove }) => (
  <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2">
    <Link to={`/batches/${b.id}`} className="mono text-[13px] font-semibold hover:underline">{b.batchCode}</Link>
    <span className="text-[12px] text-zinc-500">{b.product.name}</span>
    <Badge value={b.status} />
    {onRemove && <button onClick={onRemove} className="ml-1 text-zinc-400 hover:text-red-600" aria-label="Remove link"><X size={14} /></button>}
  </div>
);

// Batch family tree: what this batch was made from, and what was made from it
export default function Genealogy({ batch, reload }) {
  const { hasRole } = useAuth();
  const toast = useToast();
  const canEdit = hasRole('ADMIN', 'PRODUCTION_MANAGER');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ inputBatchId: '', quantity: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: all } = useApi(open ? '/batches' : null);
  const linked = new Set(batch.inputs.map((i) => i.inputBatchId));
  const options = (all || []).filter((x) => x.id !== batch.id && !linked.has(x.id));

  async function add(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post(`/batches/${batch.id}/inputs`, { inputBatchId: form.inputBatchId, quantity: form.quantity ? Number(form.quantity) : undefined });
      toast('Input batch linked'); setOpen(false); setForm({ inputBatchId: '', quantity: '' }); reload();
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  async function remove(link) {
    try { await api.delete(`/batches/${batch.id}/inputs/${link.id}`); toast('Link removed'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }

  return (
    <div className="card">
      <div className="mb-4 flex items-center justify-between">
        <div className="card-title flex items-center gap-2"><GitBranch size={15} />Batch family tree</div>
        {canEdit && <button className="btn-ghost btn-sm" onClick={() => { setError(''); setOpen(true); }}><Plus size={13} />Add input batch</button>}
      </div>

      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Made from</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {batch.inputs.length ? batch.inputs.map((l) => <Chip key={l.id} b={l.inputBatch} onRemove={canEdit ? () => remove(l) : null} />)
          : <p className="text-[13px] text-zinc-400">No input batches recorded. Add the raw-material batches used, so a problem in them can be traced to this batch.</p>}
      </div>

      <div className="my-4 flex items-center gap-2 text-zinc-300"><ArrowDown size={16} /><span className="mono rounded-lg bg-zinc-900 px-2.5 py-1 text-[13px] font-semibold text-white">{batch.batchCode}</span><ArrowDown size={16} /></div>

      <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Used to make</div>
      <div className="mt-2 flex flex-wrap gap-2">
        {batch.usedIn.length ? batch.usedIn.map((l) => <Chip key={l.id} b={l.batch} />)
          : <p className="text-[13px] text-zinc-400">Not used in any other batch.</p>}
      </div>

      <Modal open={open} title="Add input batch" description="Pick a raw-material or ingredient batch that was used to make this batch." onClose={() => setOpen(false)}>
        <form onSubmit={add} className="space-y-4">
          <FormError error={error} />
          <Field label="Input batch">
            <select className="input" required value={form.inputBatchId} onChange={(e) => setForm({ ...form, inputBatchId: e.target.value })}>
              <option value="">Select a batch…</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.batchCode} — {o.product.name}</option>)}
            </select>
          </Field>
          <Field label="Quantity used (optional)"><input className="input" type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></Field>
          <ModalFooter onCancel={() => setOpen(false)} busy={busy} submitLabel="Link batch" />
        </form>
      </Modal>
    </div>
  );
}
