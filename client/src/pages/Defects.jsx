import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Badge, EmptyState, Segmented, fmtDate } from '@/components/ui';
import { DefectForm } from '@/components/forms';

export default function Defects() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState(false);
  const { data, loading } = useApi('/defects', { status: status || undefined });
  const canManage = hasRole('ADMIN', 'QUALITY_INSPECTOR');

  return (
    <div>
      <PageHeader title="Defects & Recalls" description="Investigate defective batches, see where they went, and track hold and recall actions."
        action={canManage && <button className="btn-danger" onClick={() => setOpen(true)}><Plus size={15} />Open defect case</button>} />
      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/defects/${r.id}`)}
        toolbar={<Segmented value={status} onChange={setStatus} options={[{ value: '', label: 'All' }, { value: 'OPEN', label: 'Open' }, { value: 'INVESTIGATING', label: 'Investigating' }, { value: 'RESOLVED', label: 'Resolved' }, { value: 'CLOSED', label: 'Closed' }]} />}
        empty={<EmptyState icon={ShieldCheck} title="No defect cases" text="When a quality problem is found, open a case here to trace affected destinations." />}
        columns={[
          { key: 'caseCode', label: 'Case', render: (r) => <span className="mono font-medium text-zinc-900">{r.caseCode}</span> },
          { key: 'batch', label: 'Batch', render: (r) => <div><div className="mono">{r.batch.batchCode}</div><div className="text-[11px] text-zinc-400">{r.batch.product.name}</div></div> },
          { key: 'defectType', label: 'Defect type' },
          { key: 'severity', label: 'Severity', render: (r) => <Badge value={r.severity} /> },
          { key: 'actions', label: 'Actions', align: 'right', render: (r) => r._count.actions },
          { key: 'createdAt', label: 'Opened', render: (r) => fmtDate(r.createdAt) },
          { key: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
        ]} />
      {open && <DefectForm open onClose={() => setOpen(false)} onSaved={(d) => nav(`/defects/${d.id}`)} />}
    </div>
  );
}
