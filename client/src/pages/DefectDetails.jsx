import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ShieldAlert, Plus, MapPin, Info } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, Badge, KV, DataTable, Modal, ModalFooter, Field, FormError, PageLoader, EmptyState, CodeLink, fmtDate, fmtDateTime, fmtNum, useToast } from '@/components/ui';

const NEXT_LABEL = { INVESTIGATING: 'Start investigation', RESOLVED: 'Mark resolved', CLOSED: 'Close case' };

export default function DefectDetails() {
  const { id } = useParams();
  const toast = useToast();
  const { hasRole } = useAuth();
  const { data: d, loading, reload } = useApi(`/defects/${id}`);
  const [action, setAction] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading || !d) return <PageLoader />;
  const canManage = hasRole('ADMIN', 'QUALITY_INSPECTOR');
  const imp = d.impact;
  const totals = imp.destinations.reduce((a, x) => ({ cur: a.cur + x.currentQty, rec: a.rec + x.receivedQty, tr: a.tr + x.inTransitQty }), { cur: 0, rec: 0, tr: 0 });

  async function setStatus(status) {
    try { await api.patch(`/defects/${id}/status`, { status }); toast('Case updated'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }
  async function saveAction(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.post(`/defects/${id}/actions`, { ...action, quantity: Number(action.quantity), note: action.note || undefined }); toast(`${action.actionType === 'RECALL' ? 'Recall' : 'Hold'} action recorded`); setAction(null); reload(); }
    catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  async function actionStatus(a, status) {
    try { await api.patch(`/defects/actions/${a.id}`, { status }); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Defects & Recalls', to: '/defects' }, { label: d.caseCode }]}
        title={<span className="flex items-center gap-3"><span className="mono text-[22px]">{d.caseCode}</span><Badge value={d.status} /><Badge value={d.severity} /></span>}
        description={<>{d.defectType} · batch <Link to={`/batches/${d.batchId}`} className="mono text-brand-600 hover:underline">{d.batch.batchCode}</Link> ({d.batch.product.name})</>}
        action={canManage && d.allowedNext.map((s) => <button key={s} className={s === 'INVESTIGATING' ? 'btn' : 'btn-ghost'} onClick={() => setStatus(s)}>{NEXT_LABEL[s]}</button>)} />

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-4 card-title">Case details</div>
          <p className="mb-5 rounded-lg bg-zinc-50 p-3 text-[13px] text-zinc-700">{d.description}</p>
          <KV items={[
            ['Batch status', <Badge value={d.batch.status} />], ['Manufactured at', d.batch.manufacturedAt.name], ['Production date', fmtDate(d.batch.productionDate)],
            ['Opened', fmtDateTime(d.createdAt)], ['Last updated', fmtDateTime(d.updatedAt)], ['Batch size', fmtNum(d.batch.quantity)],
          ]} />
        </div>
        <div className="card">
          <div className="mb-4 flex items-center gap-2 card-title"><ShieldAlert size={15} className="text-red-500" />Impact summary</div>
          <div className="space-y-3">
            {[['Affected destinations', imp.destinations.length], ['Units on hand at locations', totals.cur], ['Units delivered to destinations', totals.rec], ['Units still in transit', totals.tr], ['Related shipments', imp.shipments.length]].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between text-[13px]"><span className="text-zinc-500">{k}</span><b className="tabular-nums">{fmtNum(v)}</b></div>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Potentially affected destinations</h2>
        <span className="flex items-center gap-1 text-[11px] text-zinc-400"><Info size={12} />Based on recorded movement and shipment data</span>
      </div>
      <div className="mb-6">
        <DataTable rows={imp.destinations.map((x) => ({ ...x, id: x.location.id }))} empty={<EmptyState icon={MapPin} title="No recorded destinations" />} columns={[
          { key: 'loc', label: 'Location', render: (x) => <Link to={`/locations/${x.location.id}`} className="font-medium hover:text-brand-600">{x.location.name}</Link> },
          { key: 'type', label: 'Type', render: (x) => <Badge value={x.location.type} /> },
          { key: 'cur', label: 'On hand now', align: 'right', render: (x) => fmtNum(x.currentQty) },
          { key: 'rec', label: 'Received', align: 'right', render: (x) => fmtNum(x.receivedQty) },
          { key: 'tr', label: 'In transit', align: 'right', render: (x) => fmtNum(x.inTransitQty) },
          { key: 'act', label: '', render: (x) => canManage && d.status !== 'CLOSED' && (
            <button className="btn-ghost btn-sm" onClick={() => { setError(''); setAction({ locationId: x.location.id, locationName: x.location.name, actionType: 'HOLD', quantity: x.currentQty || x.receivedQty || x.inTransitQty, note: '' }); }}>
              <Plus size={12} />Action</button>) },
        ]} />
      </div>

      <h2 className="mb-3 text-sm font-semibold">Hold & recall actions</h2>
      <div className="mb-6">
        <DataTable rows={d.actions} empty={<EmptyState title="No actions recorded" text="Use “Action” on a destination above to record a hold or recall." />} columns={[
          { key: 'type', label: 'Action', render: (a) => <Badge value={a.actionType} /> },
          { key: 'loc', label: 'Location', render: (a) => a.location.name },
          { key: 'qty', label: 'Quantity', align: 'right', render: (a) => fmtNum(a.quantity) },
          { key: 'note', label: 'Note', render: (a) => a.note || '—' },
          { key: 'date', label: 'Created', render: (a) => fmtDate(a.createdAt) },
          { key: 'status', label: 'Status', render: (a) => canManage ? (
            <select className="input w-36 py-1 text-xs" value={a.status} onChange={(e) => actionStatus(a, e.target.value)}>
              {['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
            </select>) : <Badge value={a.status} /> },
        ]} />
      </div>

      <h2 className="mb-3 text-sm font-semibold">Related shipments</h2>
      <DataTable rows={imp.shipments} empty={<EmptyState title="Batch was never shipped" />} columns={[
        { key: 'code', label: 'Shipment', render: (s) => <CodeLink to={`/shipments/${s.id}`}>{s.shipmentCode}</CodeLink> },
        { key: 'route', label: 'Route', render: (s) => `${s.source.name} → ${s.destination.name}` },
        { key: 'qty', label: 'Units', align: 'right', render: (s) => fmtNum(s.quantity) },
        { key: 'dispatch', label: 'Dispatched', render: (s) => fmtDate(s.dispatchDate) },
        { key: 'status', label: 'Status', render: (s) => <Badge value={s.status} /> },
      ]} />

      <Modal open={!!action} onClose={() => setAction(null)} title="Record action" description={action?.locationName}>
        {action && (
          <form onSubmit={saveAction} className="space-y-4">
            <FormError error={error} />
            <Field group label="Action type">
              <div className="grid grid-cols-2 gap-2">
                {['HOLD', 'RECALL'].map((t) => (
                  <button type="button" key={t} onClick={() => setAction({ ...action, actionType: t })}
                    className={`rounded-lg border-2 py-2 text-[13px] font-medium ${action.actionType === t ? (t === 'RECALL' ? 'border-red-500 bg-red-50 text-red-700' : 'border-amber-500 bg-amber-50 text-amber-800') : 'border-zinc-200 text-zinc-600'}`}>
                    {t === 'HOLD' ? 'Hold stock' : 'Recall stock'}</button>
                ))}
              </div>
            </Field>
            <Field label="Quantity"><input className="input" type="number" min="1" required value={action.quantity} onChange={(e) => setAction({ ...action, quantity: e.target.value })} /></Field>
            <Field label="Note"><textarea rows={2} className="input" value={action.note} onChange={(e) => setAction({ ...action, note: e.target.value })} placeholder="Instructions sent to the location…" /></Field>
            {action.actionType === 'RECALL' && <p className="text-xs text-red-600">Recording a recall marks the whole batch as Recalled.</p>}
            <ModalFooter onCancel={() => setAction(null)} busy={busy} submitLabel="Record action" danger={action.actionType === 'RECALL'} />
          </form>
        )}
      </Modal>
    </div>
  );
}
