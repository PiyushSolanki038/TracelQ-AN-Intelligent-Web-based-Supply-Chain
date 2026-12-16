import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, Power, Boxes } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Badge, KV, PageLoader, EmptyState, fmtNum, fmtDate, useToast } from '@/components/ui';
import { LocationForm } from './Locations';
import RouteMap from '@/components/RouteMap';

export default function LocationDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { hasRole } = useAuth();
  const { data: l, loading, reload } = useApi(`/locations/${id}`);
  const [edit, setEdit] = useState(false);
  if (loading || !l) return <PageLoader />;
  const units = l.stock.reduce((s, x) => s + x.quantity, 0);

  async function toggle() {
    try { await api.put(`/locations/${id}`, { isActive: !l.isActive }); toast(l.isActive ? 'Location deactivated' : 'Location activated'); reload(); }
    catch (e) { toast(errMsg(e), 'error'); }
  }

  return (
    <div>
      <PageHeader title={l.name} crumbs={[{ label: 'Locations', to: '/locations' }, { label: l.name }]}
        action={hasRole('ADMIN') && <>
          <button className="btn-ghost" onClick={toggle}><Power size={14} />{l.isActive ? 'Deactivate' : 'Activate'}</button>
          <button className="btn" onClick={() => setEdit(true)}><Pencil size={14} />Edit</button>
        </>} />
      <div className="card mb-6">
        <KV cols={4} items={[
          ['Type', <Badge value={l.type} />], ['Status', <Badge value={l.isActive ? 'ACTIVE' : 'CLOSED'} tone={l.isActive ? 'green' : 'zinc'} />],
          ['Batches stocked', l.stock.length], ['Units on hand', fmtNum(units)],
          ['Address', l.address], ['Contact', l.contact],
        ]} />
      </div>
      {l.latitude != null && <div className="mb-6"><RouteMap stops={[l]} height={240} highlightLast={false} /></div>}
      <h2 className="mb-3 text-sm font-semibold">Stock at this location</h2>
      <DataTable rows={l.stock} onRowClick={(s) => nav(`/batches/${s.batchId}`)}
        empty={<EmptyState icon={Boxes} title="No stock recorded here" />}
        columns={[
          { key: 'batch', label: 'Batch ID', render: (s) => <span className="mono font-medium">{s.batch.batchCode}</span> },
          { key: 'product', label: 'Product', render: (s) => s.batch.product.name },
          { key: 'expiry', label: 'Expiry', render: (s) => fmtDate(s.batch.expiryDate) },
          { key: 'quantity', label: 'Units', align: 'right', render: (s) => fmtNum(s.quantity) },
          { key: 'status', label: 'Status', render: (s) => <Badge value={s.batch.status} /> },
        ]} />
      {edit && <LocationForm open initial={l} onClose={() => setEdit(false)} onSaved={reload} />}
    </div>
  );
}
