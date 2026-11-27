import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, Archive, Boxes } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Badge, KV, PageLoader, EmptyState, fmtDate, fmtNum, useToast, useConfirm } from '@/components/ui';
import { ProductForm } from './Products';

export default function ProductDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { hasRole } = useAuth();
  const { data: p, loading, reload } = useApi(`/products/${id}`);
  const [edit, setEdit] = useState(false);
  if (loading || !p) return <PageLoader />;
  const canEdit = hasRole('ADMIN', 'PRODUCTION_MANAGER');
  const produced = p.batches.reduce((s, b) => s + b.quantity, 0);

  async function archive() {
    if (!(await confirm({ title: 'Archive product?', message: 'New batches cannot be created for an archived product. Existing batches are not affected.', confirmLabel: 'Archive', danger: true }))) return;
    try { await api.patch(`/products/${id}/archive`); toast('Product archived'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }

  return (
    <div>
      <PageHeader title={p.name} crumbs={[{ label: 'Products', to: '/products' }, { label: p.sku }]}
        action={canEdit && !p.isArchived && <>
          <button className="btn-ghost" onClick={archive}><Archive size={14} />Archive</button>
          <button className="btn" onClick={() => setEdit(true)}><Pencil size={14} />Edit</button>
        </>} />
      <div className="card mb-6">
        <KV cols={4} items={[
          ['SKU', <span className="mono">{p.sku}</span>], ['Category', p.category],
          ['Total batches', p.batches.length], ['Units produced', fmtNum(produced)],
          ['Status', <Badge value={p.isArchived ? 'CLOSED' : 'ACTIVE'} tone={p.isArchived ? 'zinc' : 'green'} />], ['Added', fmtDate(p.createdAt)],
        ]} />
        {p.description && <p className="mt-5 border-t border-zinc-100 pt-4 text-[13px] text-zinc-600">{p.description}</p>}
      </div>
      <h2 className="mb-3 text-sm font-semibold">Batches</h2>
      <DataTable rows={p.batches} onRowClick={(b) => nav(`/batches/${b.id}`)}
        empty={<EmptyState icon={Boxes} title="No batches yet" text="Batches for this product will appear here." />}
        columns={[
          { key: 'batchCode', label: 'Batch ID', render: (b) => <span className="mono font-medium">{b.batchCode}</span> },
          { key: 'quantity', label: 'Quantity', align: 'right', render: (b) => fmtNum(b.quantity) },
          { key: 'productionDate', label: 'Produced', render: (b) => fmtDate(b.productionDate) },
          { key: 'expiryDate', label: 'Expiry', render: (b) => fmtDate(b.expiryDate) },
          { key: 'factory', label: 'Factory', render: (b) => b.manufacturedAt.name },
          { key: 'status', label: 'Status', render: (b) => <Badge value={b.status} /> },
        ]} />
      {edit && <ProductForm open initial={p} onClose={() => setEdit(false)} onSaved={reload} />}
    </div>
  );
}
