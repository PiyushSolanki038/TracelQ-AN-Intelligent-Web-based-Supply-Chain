import { useState } from 'react';
import { Boxes, Truck, ClipboardCheck, ShieldAlert, Download, Eye } from 'lucide-react';
import { api, downloadCsv, downloadXlsx, errMsg } from '@/lib/api';
import { PageHeader, Spinner, EmptyState, useToast } from '@/components/ui';

const REPORTS = [
  { type: 'batches', title: 'Batch register', text: 'Every batch with product, factory, dates, initial and current quantity, and status.', icon: Boxes, tone: 'bg-brand-50 text-brand-600' },
  { type: 'shipments', title: 'Shipment status', text: 'All shipments with route, units, carrier, dispatch, expected and delivery dates.', icon: Truck, tone: 'bg-sky-50 text-sky-600' },
  { type: 'inspections', title: 'Quality inspections', text: 'Inspection history per batch with inspector, result and notes.', icon: ClipboardCheck, tone: 'bg-emerald-50 text-emerald-600' },
  { type: 'defects', title: 'Defects & recalls', text: 'Defect cases with severity, status and number of hold/recall actions.', icon: ShieldAlert, tone: 'bg-red-50 text-red-600' },
];

export default function Reports() {
  const toast = useToast();
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState('');

  async function show(type) {
    setBusy(`p-${type}`);
    try { const { data } = await api.get(`/reports/${type}`); setPreview({ type, rows: data }); } catch (e) { toast(errMsg(e), 'error'); }
    setBusy('');
  }
  async function excel(type) {
    setBusy(`x-${type}`);
    try { const { data } = await api.get(`/reports/${type}`); await downloadXlsx(data, type); toast('Excel file downloaded'); } catch (e) { toast(errMsg(e), 'error'); }
    setBusy('');
  }
  async function pdf(type) {
    setBusy(`f-${type}`);
    try { const { data } = await api.get(`/reports/${type}`); setPreview({ type, rows: data }); setTimeout(() => window.print(), 300); } catch (e) { toast(errMsg(e), 'error'); }
    setBusy('');
  }
  async function download(type) {
    setBusy(`d-${type}`);
    try { await downloadCsv(type); toast('Report downloaded'); } catch (e) { toast(errMsg(e), 'error'); }
    setBusy('');
  }

  return (
    <div>
      <PageHeader title="Reports" description="Operational reports generated from live records. Export to CSV for Excel or Google Sheets." />
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {REPORTS.map((r) => (
          <div key={r.type} className={`card flex gap-4 ${preview?.type === r.type ? 'border-brand-300 ring-4 ring-brand-500/10' : ''}`}>
            <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${r.tone}`}><r.icon size={18} /></div>
            <div className="flex-1">
              <div className="card-title">{r.title}</div>
              <p className="mt-1 text-[13px] text-zinc-500">{r.text}</p>
              <div className="mt-4 flex gap-2">
                <button className="btn-ghost btn-sm" onClick={() => show(r.type)}>{busy === `p-${r.type}` ? <Spinner size={13} /> : <Eye size={13} />}Preview</button>
                <button className="btn btn-sm" onClick={() => download(r.type)}>{busy === `d-${r.type}` ? <Spinner size={13} /> : <Download size={13} />}Export CSV</button>
                <button className="btn-ghost btn-sm" onClick={() => excel(r.type)}>{busy === `x-${r.type}` ? <Spinner size={13} /> : <Download size={13} />}Excel</button>
                <button className="btn-ghost btn-sm" onClick={() => pdf(r.type)}>{busy === `f-${r.type}` ? <Spinner size={13} /> : <Download size={13} />}PDF</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {preview && (
        <div className="card animate-in p-0">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
            <div className="card-title">{REPORTS.find((r) => r.type === preview.type).title} <span className="ml-1 font-normal text-zinc-400">· {preview.rows.length} rows</span></div>
            <button className="text-xs text-zinc-500 hover:text-zinc-900" onClick={() => setPreview(null)}>Close</button>
          </div>
          {preview.rows.length === 0 ? <EmptyState title="No data yet" /> : (
            <div className="max-h-[480px] overflow-auto">
              <table className="w-full text-[12.5px]">
                <thead className="sticky top-0 bg-zinc-50"><tr>{Object.keys(preview.rows[0]).map((k) => <th key={k} className="whitespace-nowrap px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{k}</th>)}</tr></thead>
                <tbody>{preview.rows.map((row, i) => <tr key={i} className="border-t border-zinc-50">{Object.values(row).map((v, j) => <td key={j} className="whitespace-nowrap px-4 py-2 text-zinc-700">{String(v ?? '—')}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
