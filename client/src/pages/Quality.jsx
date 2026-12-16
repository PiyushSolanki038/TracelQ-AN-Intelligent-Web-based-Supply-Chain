import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ClipboardCheck, Paperclip } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Badge, StatCard, EmptyState, Segmented, fmtDateTime, useToast } from '@/components/ui';
import { InspectionForm } from '@/components/forms';
import { CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

export default function Quality() {
  const { hasRole } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [result, setResult] = useState('');
  const [open, setOpen] = useState(false);
  const { data, loading, reload } = useApi('/inspections', { result: result || undefined });
  const { data: sum, reload: reloadSum } = useApi('/inspections/summary');
  const canInspect = hasRole('ADMIN', 'QUALITY_INSPECTOR');

  async function viewAttachment(e, id) {
    e.stopPropagation();
    try { const { data } = await api.get(`/inspections/${id}/attachment`); window.open(data.url, '_blank'); }
    catch (err) { toast(errMsg(err), 'error'); }
  }

  return (
    <div>
      <PageHeader title="Quality Inspections" description="Inspection records for every batch. Failed inspections automatically place the batch on hold."
        action={canInspect && <button className="btn" onClick={() => setOpen(true)}><Plus size={15} />New inspection</button>} />
      <div className="mb-6 grid grid-cols-3 gap-4">
        <StatCard label="Passed" value={sum?.PASSED || 0} icon={CheckCircle2} tone="green" />
        <StatCard label="Needs review" value={sum?.NEEDS_REVIEW || 0} icon={AlertCircle} tone="amber" />
        <StatCard label="Failed" value={sum?.FAILED || 0} icon={XCircle} tone="red" />
      </div>
      <DataTable loading={loading} rows={data || []} onRowClick={(r) => nav(`/batches/${r.batchId}`)}
        toolbar={<Segmented value={result} onChange={setResult} options={[{ value: '', label: 'All' }, { value: 'PASSED', label: 'Passed' }, { value: 'NEEDS_REVIEW', label: 'Needs review' }, { value: 'FAILED', label: 'Failed' }]} />}
        empty={<EmptyState icon={ClipboardCheck} title="No inspections recorded" text="Record an inspection to build the quality history of a batch." />}
        columns={[
          { key: 'date', label: 'Date', render: (r) => fmtDateTime(r.inspectedAt) },
          { key: 'batch', label: 'Batch', render: (r) => <span className="mono font-medium">{r.batch.batchCode}</span> },
          { key: 'product', label: 'Product', render: (r) => r.batch.product.name },
          { key: 'inspector', label: 'Inspector', render: (r) => r.inspector.name },
          { key: 'checks', label: 'Checklist', render: (r) => r.checklist ? `${r.checklist.filter((c) => c.ok).length}/${r.checklist.length}` : '—' },
          { key: 'result', label: 'Result', render: (r) => <Badge value={r.result} /> },
          { key: 'file', label: '', render: (r) => r.attachmentUrl && <button onClick={(e) => viewAttachment(e, r.id)} className="text-zinc-400 hover:text-brand-600"><Paperclip size={14} /></button> },
        ]} />
      {open && <InspectionForm open onClose={() => setOpen(false)} onSaved={() => { reload(); reloadSum(); }} />}
    </div>
  );
}
