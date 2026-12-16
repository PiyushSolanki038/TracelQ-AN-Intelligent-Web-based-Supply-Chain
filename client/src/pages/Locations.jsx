import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Factory, Warehouse, Store, MapPin } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Modal, ModalFooter, Field, FormError, Badge, EmptyState, Segmented, useToast } from '@/components/ui';

const TYPES = ['FACTORY', 'WAREHOUSE', 'DISTRIBUTION_CENTER'];
export const TYPE_ICON = { FACTORY: Factory, WAREHOUSE: Warehouse, DISTRIBUTION_CENTER: Store };
const empty = { name: '', type: 'WAREHOUSE', address: '', contact: '' };

export function LocationForm({ open, onClose, initial, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(initial || empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const num = (v) => (v === '' || v == null ? null : Number(v));
      const body = { name: form.name, type: form.type, address: form.address, contact: form.contact || undefined, latitude: num(form.latitude), longitude: num(form.longitude) };
      initial?.id ? await api.put(`/locations/${initial.id}`, body) : await api.post('/locations', body);
      toast(initial?.id ? 'Location updated' : 'Location added'); onSaved(); onClose();
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Edit location' : 'New location'} description="Factories, warehouses and distribution centres in your network.">
      <form onSubmit={save} className="space-y-4">
        <FormError error={error} />
        <Field group label="Type">
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((t) => { const Icon = TYPE_ICON[t]; return (
              <button type="button" key={t} onClick={() => setForm({ ...form, type: t })}
                className={`flex flex-col items-center gap-1.5 rounded-lg border-2 py-3 text-xs font-medium transition ${form.type === t ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-zinc-200 text-zinc-600 hover:border-zinc-300'}`}>
                <Icon size={18} />{t === 'DISTRIBUTION_CENTER' ? 'Distribution' : t[0] + t.slice(1).toLowerCase()}
              </button>); })}
          </div>
        </Field>
        <Field label="Name"><input className="input" required value={form.name} onChange={set('name')} placeholder="Warehouse A — Rajkot" /></Field>
        <Field label="Address"><input className="input" required value={form.address} onChange={set('address')} /></Field>
        <Field label="Contact"><input className="input" value={form.contact || ''} onChange={set('contact')} placeholder="Name · phone" /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Latitude" hint="Used for the map — right-click a place in Google Maps to copy it"><input className="input" type="number" step="any" min="-90" max="90" value={form.latitude ?? ''} onChange={set('latitude')} placeholder="22.2734" /></Field>
          <Field label="Longitude"><input className="input" type="number" step="any" min="-180" max="180" value={form.longitude ?? ''} onChange={set('longitude')} placeholder="70.6427" /></Field>
        </div>
        <ModalFooter onCancel={onClose} busy={busy} submitLabel={initial?.id ? 'Save changes' : 'Add location'} />
      </form>
    </Modal>
  );
}

export default function Locations() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const [type, setType] = useState('');
  const [open, setOpen] = useState(false);
  const { data, loading, reload } = useApi('/locations', { type: type || undefined });

  return (
    <div>
      <PageHeader title="Locations" description="The registered sites that batches are produced at, stored in and shipped between."
        action={hasRole('ADMIN') && <button className="btn" onClick={() => setOpen(true)}><Plus size={15} />New location</button>} />
      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/locations/${r.id}`)}
        toolbar={<Segmented value={type} onChange={setType} options={[{ value: '', label: 'All' }, { value: 'FACTORY', label: 'Factories' }, { value: 'WAREHOUSE', label: 'Warehouses' }, { value: 'DISTRIBUTION_CENTER', label: 'Distribution' }]} />}
        empty={<EmptyState icon={MapPin} title="No locations yet" text="Add at least one factory before creating batches." />}
        columns={[
          { key: 'name', label: 'Location', render: (r) => { const Icon = TYPE_ICON[r.type]; return (
            <div className="flex items-center gap-3"><div className="grid h-8 w-8 place-items-center rounded-lg bg-zinc-100 text-zinc-500"><Icon size={15} /></div><span className="font-medium text-zinc-900">{r.name}</span></div>); } },
          { key: 'type', label: 'Type', render: (r) => <Badge value={r.type} /> },
          { key: 'address', label: 'Address' },
          { key: 'contact', label: 'Contact' },
          { key: 'isActive', label: 'Status', render: (r) => <Badge value={r.isActive ? 'ACTIVE' : 'CLOSED'} tone={r.isActive ? 'green' : 'zinc'} /> },
        ]} />
      {open && <LocationForm open onClose={() => setOpen(false)} onSaved={reload} />}
    </div>
  );
}
