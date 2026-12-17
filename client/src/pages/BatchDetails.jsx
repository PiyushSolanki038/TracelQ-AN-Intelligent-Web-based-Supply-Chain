import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClipboardCheck, ShieldAlert, PauseCircle, PlayCircle, ScanSearch, MapPin, Printer, PackageX, QrCode as QrCodeIcon, Siren } from 'lucide-react';
import { api, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, Badge, KV, Tabs, DataTable, PageLoader, EmptyState, CodeLink, Modal, ModalFooter, Field, FormError, fmtDate, fmtDateTime, fmtNum, useToast } from '@/components/ui';
import { errMsg } from '@/lib/api';
import { InspectionForm, DefectForm, ReasonModal } from '@/components/forms';
import Timeline from '@/components/Timeline';
import Genealogy from '@/components/Genealogy';

export default function BatchDetails() {
  const { id } = useParams();
  const toast = useToast();
  const { hasRole } = useAuth();
  const { data: b, loading, reload } = useApi(`/batches/${id}`);
  const [tab, setTab] = useState('timeline');
  const [modal, setModal] = useState(null);
  const [dmg, setDmg] = useState(null);
  const [dmgErr, setDmgErr] = useState('');
  if (loading || !b) return <PageLoader />;

  const timeline = [
    ...b.movements.map((m) => ({ kind: 'movement', at: m.timestamp, ...m })),
    ...b.inspections.map((i) => ({ kind: 'inspection', at: i.inspectedAt, ...i })),
    ...b.defectCases.map((d) => ({ kind: 'defect', at: d.createdAt, ...d })),
  ].sort((x, y) => new Date(x.at) - new Date(y.at));

  const shipped = b.shipmentItems.filter((i) => !['PLANNED', 'CANCELLED'].includes(i.shipment.status)).reduce((s, i) => s + i.quantity, 0);
  const pct = Math.round((b.currentQuantity / b.quantity) * 100);
  const lastInspection = b.inspections[0];
  const isQI = hasRole('ADMIN', 'QUALITY_INSPECTOR');

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Batches', to: '/batches' }, { label: b.batchCode }]}
        title={<span className="flex items-center gap-3"><span className="mono text-[22px]">{b.batchCode}</span><Badge value={b.status} /></span>}
        description={`${b.product.name} · manufactured at ${b.manufacturedAt.name} on ${fmtDate(b.productionDate)}`}
        action={<>
          <Link to={`/trace?code=${b.batchCode}`} className="btn-ghost"><ScanSearch size={14} />Trace</Link>
          <Link to={`/batches/${b.id}/label`} className="btn-ghost"><Printer size={14} />Label & QR</Link>
          <a href={`/p/${b.id}`} target="_blank" rel="noreferrer" className="btn-ghost"><QrCodeIcon size={14} />Public page</a>
          {b.status === 'ACTIVE' && hasRole('ADMIN', 'QUALITY_INSPECTOR', 'WAREHOUSE_MANAGER') && <button className="btn-ghost" onClick={() => setModal('hold')}><PauseCircle size={14} />Hold</button>}
          {b.status === 'ON_HOLD' && isQI && <button className="btn-ghost" onClick={() => setModal('release')}><PlayCircle size={14} />Release hold</button>}
          {hasRole('ADMIN', 'QUALITY_INSPECTOR', 'PRODUCTION_MANAGER') && <Link to={`/recall-drill/${b.id}`} className="btn-ghost"><Siren size={14} />Mock recall</Link>}
          {isQI && <button className="btn-ghost" onClick={() => setModal('defect')}><ShieldAlert size={14} />Open defect</button>}
          {isQI && <button className="btn" onClick={() => setModal('inspect')}><ClipboardCheck size={14} />Inspect</button>}
        </>} />

      {b.status !== 'ACTIVE' && (
        <div className={`mb-6 flex items-center gap-3 rounded-xl border px-4 py-3 text-[13px] ${b.status === 'ON_HOLD' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
          <ShieldAlert size={16} />
          {b.status === 'ON_HOLD' && 'This batch is on hold. It cannot be dispatched until an authorized user records a resolution.'}
          {b.status === 'DEFECTIVE' && 'This batch has an open defect case and cannot be shipped. Review affected destinations in the defect case.'}
          {b.status === 'RECALLED' && 'This batch has been recalled. Track recall actions in the defect case.'}
        </div>
      )}

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <KV items={[
            ['Product', <Link to={`/products/${b.productId}`} className="hover:text-brand-600">{b.product.name}</Link>],
            ['SKU', <span className="mono">{b.product.sku}</span>],
            ['Manufactured at', b.manufacturedAt.name],
            ['Production date', fmtDate(b.productionDate)],
            ['Expiry date', fmtDate(b.expiryDate)],
            ['Created by', b.createdBy.name],
            ['Last inspection', lastInspection ? <span className="flex items-center gap-2"><Badge value={lastInspection.result} /><span className="text-xs text-zinc-400">{fmtDate(lastInspection.inspectedAt)}</span></span> : 'Not inspected'],
            ['Units shipped', fmtNum(shipped)],
            ['Defect cases', b.defectCases.length],
          ]} />
          {b.notes && <p className="mt-5 border-t border-zinc-100 pt-4 text-[13px] text-zinc-600">{b.notes}</p>}
        </div>
        <div className="card">
          <div className="text-xs text-zinc-500">Recorded quantity in supply chain</div>
          <div className="mt-1 flex items-baseline gap-2"><span className="text-3xl font-semibold tabular-nums">{fmtNum(b.currentQuantity)}</span><span className="text-[13px] text-zinc-400">/ {fmtNum(b.quantity)} produced</span></div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} /></div>
          <div className="mt-1 text-[11px] text-zinc-400">{b.quantity - b.currentQuantity > 0 ? `${fmtNum(b.quantity - b.currentQuantity)} units in transit or written off` : 'All produced units are on hand at locations'}</div>
          <div className="mt-5 text-xs font-medium text-zinc-500">Stock by location</div>
          {b.stock.length > 0 && hasRole('ADMIN', 'WAREHOUSE_MANAGER', 'DISTRIBUTOR', 'PRODUCTION_MANAGER') && (
            <button onClick={() => { setDmg({ locationId: b.stock[0].locationId, quantity: '', reason: '' }); setDmgErr(''); }} className="mt-3 flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-orange-600"><PackageX size={13} />Report damaged / lost stock</button>
          )}
          <div className="mt-2 space-y-1.5">
            {b.stock.length === 0 && <div className="text-[13px] text-zinc-400">No stock on hand.</div>}
            {b.stock.map((s) => (
              <Link to={`/locations/${s.locationId}`} key={s.id} className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 text-[13px] hover:bg-zinc-100">
                <span className="flex items-center gap-2"><MapPin size={13} className="text-zinc-400" />{s.location.name}</span><b className="tabular-nums">{fmtNum(s.quantity)}</b>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'timeline', label: 'Timeline', count: timeline.length },
        { value: 'family', label: 'Family tree', count: b.inputs.length + b.usedIn.length },
        { value: 'shipments', label: 'Shipments', count: b.shipmentItems.length },
        { value: 'inspections', label: 'Inspections', count: b.inspections.length },
        { value: 'defects', label: 'Defect cases', count: b.defectCases.length },
      ]} />

      {tab === 'timeline' && <div className="card"><Timeline items={timeline} /></div>}
      {tab === 'family' && <Genealogy batch={b} reload={reload} />}
      {tab === 'shipments' && (
        <DataTable rows={b.shipmentItems} empty={<EmptyState title="No shipments yet" text="Shipments that include this batch will be listed here." />} columns={[
          { key: 'code', label: 'Shipment', render: (it) => <CodeLink to={`/shipments/${it.shipmentId}`}>{it.shipment.shipmentCode}</CodeLink> },
          { key: 'route', label: 'Route', render: (it) => `${it.shipment.source.name} → ${it.shipment.destination.name}` },
          { key: 'quantity', label: 'Quantity', align: 'right', render: (it) => fmtNum(it.quantity) },
          { key: 'dispatch', label: 'Dispatched', render: (it) => fmtDate(it.shipment.dispatchDate) },
          { key: 'status', label: 'Status', render: (it) => <Badge value={it.shipment.status} /> },
        ]} />
      )}
      {tab === 'inspections' && (
        <DataTable rows={b.inspections} empty={<EmptyState icon={ClipboardCheck} title="Not inspected yet" />} columns={[
          { key: 'date', label: 'Date', render: (i) => fmtDateTime(i.inspectedAt) },
          { key: 'inspector', label: 'Inspector', render: (i) => i.inspector.name },
          { key: 'result', label: 'Result', render: (i) => <Badge value={i.result} /> },
          { key: 'checks', label: 'Checklist', render: (i) => i.checklist ? `${i.checklist.filter((c) => c.ok).length}/${i.checklist.length} passed` : '—' },
          { key: 'notes', label: 'Notes', render: (i) => <span className="block max-w-xs truncate">{i.notes || '—'}</span> },
        ]} />
      )}
      {tab === 'defects' && (
        <DataTable rows={b.defectCases} empty={<EmptyState icon={ShieldAlert} title="No defect cases" />} columns={[
          { key: 'caseCode', label: 'Case', render: (d) => <CodeLink to={`/defects/${d.id}`}>{d.caseCode}</CodeLink> },
          { key: 'defectType', label: 'Type' },
          { key: 'severity', label: 'Severity', render: (d) => <Badge value={d.severity} /> },
          { key: 'status', label: 'Status', render: (d) => <Badge value={d.status} /> },
          { key: 'createdAt', label: 'Opened', render: (d) => fmtDate(d.createdAt) },
        ]} />
      )}

      <Modal open={!!dmg} onClose={() => setDmg(null)} title="Report damaged or lost stock" description="The units are removed from recorded stock and logged on the batch timeline.">
        {dmg && (
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault(); setDmgErr('');
            try { await api.post(`/batches/${b.id}/adjust`, { ...dmg, quantity: Number(dmg.quantity) }); toast('Stock written off'); setDmg(null); reload(); }
            catch (err) { setDmgErr(errMsg(err)); }
          }}>
            <FormError error={dmgErr} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="Location"><select className="input" value={dmg.locationId} onChange={(e) => setDmg({ ...dmg, locationId: e.target.value })}>
                {b.stock.map((s) => <option key={s.locationId} value={s.locationId}>{s.location.name} ({fmtNum(s.quantity)})</option>)}</select></Field>
              <Field label="Units"><input className="input" type="number" min="1" required value={dmg.quantity} onChange={(e) => setDmg({ ...dmg, quantity: e.target.value })} /></Field>
            </div>
            <Field label="What happened?"><textarea rows={2} className="input" required minLength={5} value={dmg.reason} onChange={(e) => setDmg({ ...dmg, reason: e.target.value })} placeholder="e.g. Water damage in rack B-4" /></Field>
            <ModalFooter onCancel={() => setDmg(null)} submitLabel="Write off stock" danger />
          </form>
        )}
      </Modal>

      {modal === 'inspect' && <InspectionForm open batchId={b.id} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === 'defect' && <DefectForm open batchId={b.id} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === 'hold' && <ReasonModal open title="Place batch on hold" description="Held batches cannot be dispatched." submitLabel="Place on hold" danger
        onClose={() => setModal(null)} onSubmit={async (reason) => { await api.post(`/batches/${b.id}/hold`, { reason }); toast('Batch placed on hold'); reload(); }} />}
      {modal === 'release' && <ReasonModal open title="Release hold" description="Record the approved resolution. This is saved to the audit log." label="Resolution" submitLabel="Release batch"
        onClose={() => setModal(null)} onSubmit={async (reason) => { await api.post(`/batches/${b.id}/release`, { reason }); toast('Hold released'); reload(); }} />}
    </div>
  );
}
