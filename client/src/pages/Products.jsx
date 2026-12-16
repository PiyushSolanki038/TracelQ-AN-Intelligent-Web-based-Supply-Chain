import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Package } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Modal, ModalFooter, Field, FormError, EmptyState, Segmented, fmtDate, useToast } from '@/components/ui';

const empty = { name: '', sku: '', category: '', description: '' };

export function ProductForm({ open, onClose, initial, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(initial || empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = { name: form.name, sku: form.sku.toUpperCase(), category: form.category, description: form.description || undefined };
      const { data } = initial?.id ? await api.put(`/products/${initial.id}`, body) : await api.post('/products', body);
      toast(initial?.id ? 'Product updated' : 'Product created'); onSaved(data); onClose();
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Edit product' : 'New product'} description="Products are the catalogue items that batches are produced from.">
      <form onSubmit={save} className="space-y-4">
        <FormError error={error} />
        <Field label="Product name"><input className="input" required value={form.name} onChange={set('name')} placeholder="Classic Biscuits" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="SKU" hint="Must be unique"><input className="input mono uppercase" required value={form.sku} onChange={set('sku')} placeholder="CB-001" /></Field>
          <Field label="Category"><input className="input" required value={form.category} onChange={set('category')} placeholder="Bakery" /></Field>
        </div>
        <Field label="Description"><textarea rows={3} className="input" value={form.description || ''} onChange={set('description')} /></Field>
        <ModalFooter onCancel={onClose} busy={busy} submitLabel={initial?.id ? 'Save changes' : 'Create product'} />
      </form>
    </Modal>
  );
}

export default function Products() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState('false');
  const [open, setOpen] = useState(false);
  const { data, loading, reload } = useApi('/products', { search, archived });
  const canEdit = hasRole('ADMIN', 'PRODUCTION_MANAGER');

  return (
    <div>
      <PageHeader title="Products" description="Your product catalogue and the batches produced for each item."
        action={canEdit && <button className="btn" onClick={() => setOpen(true)}><Plus size={15} />New product</button>} />
      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/products/${r.id}`)}
        toolbar={<>
          <div className="relative w-72"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input className="input pl-8" placeholder="Search by name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <div className="ml-auto"><Segmented value={archived} onChange={setArchived} options={[{ value: 'false', label: 'Active' }, { value: 'true', label: 'Archived' }]} /></div>
        </>}
        empty={<EmptyState icon={Package} title="No products found" text="Add your first product to start creating batches."
          action={canEdit && <button className="btn" onClick={() => setOpen(true)}><Plus size={15} />New product</button>} />}
        columns={[
          { key: 'name', label: 'Product', render: (r) => <div><div className="font-medium text-zinc-900">{r.name}</div><div className="text-xs text-zinc-500">{r.description?.slice(0, 50) || r.category}</div></div> },
          { key: 'sku', label: 'SKU', render: (r) => <span className="mono rounded bg-zinc-100 px-1.5 py-0.5">{r.sku}</span> },
          { key: 'category', label: 'Category' },
          { key: 'batches', label: 'Batches', align: 'right', render: (r) => r._count.batches },
          { key: 'createdAt', label: 'Added', render: (r) => fmtDate(r.createdAt) },
        ]} />
      {open && <ProductForm open onClose={() => setOpen(false)} onSaved={reload} />}
    </div>
  );
}
