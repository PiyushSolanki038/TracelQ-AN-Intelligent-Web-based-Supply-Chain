import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, ScrollText, ChevronLeft } from 'lucide-react';
import { useApi } from '@/lib/api';
import { PageHeader, Badge, EmptyState, fmtDateTime, human } from '@/components/ui';

const ENTITIES = ['Product', 'Batch', 'Location', 'Shipment', 'Inspection', 'DefectCase', 'RecallAction', 'User'];
const ACTION_TONE = { CREATE: 'green', UPDATE: 'blue', STATUS_CHANGE: 'amber', ARCHIVE: 'zinc', DELETE: 'red' };

export default function AuditLogs() {
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [openRow, setOpenRow] = useState(null);
  const { data, loading } = useApi('/audit-logs', { entityType: entityType || undefined, page });

  return (
    <div>
      <PageHeader title="Audit Logs" description="A tamper-evident record of who changed what, and when." />
      <div className="overflow-hidden rounded-xl border border-zinc-200/80 bg-surface">
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-3">
          <select className="input w-48" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
            <option value="">All record types</option>{ENTITIES.map((e) => <option key={e}>{e}</option>)}
          </select>
          {data && <span className="ml-auto text-xs text-zinc-500">{data.total} entries</span>}
        </div>
        <table className="w-full text-[13px]">
          <thead><tr className="border-b border-zinc-100 bg-zinc-50/60">
            {['', 'Time', 'User', 'Action', 'Record', 'Record ID'].map((h) => <th key={h} className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{h}</th>)}
          </tr></thead>
          <tbody>
            {loading && [0, 1, 2, 3, 4].map((i) => <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="skeleton h-4" /></td></tr>)}
            {!loading && data?.rows.map((r) => (
              <Fragment key={r.id}>
                <tr className="cursor-pointer border-b border-zinc-50 hover:bg-zinc-50/80" onClick={() => setOpenRow(openRow === r.id ? null : r.id)}>
                  <td className="w-8 pl-4 text-zinc-400">{openRow === r.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-zinc-500">{fmtDateTime(r.timestamp)}</td>
                  <td className="px-4 py-3"><div className="font-medium">{r.user?.name || 'System'}</div><div className="text-[11px] text-zinc-400">{human(r.user?.role)}</div></td>
                  <td className="px-4 py-3"><Badge value={r.action} tone={ACTION_TONE[r.action]} /></td>
                  <td className="px-4 py-3">{r.entityType}</td>
                  <td className="mono px-4 py-3 text-zinc-400">{r.entityId.slice(0, 8)}…</td>
                </tr>
                {openRow === r.id && (
                  <tr className="bg-zinc-50/60"><td colSpan={6} className="px-12 py-3">
                    <pre className="mono overflow-x-auto rounded-lg border border-zinc-200 bg-surface p-3 text-[11.5px] text-zinc-700">{JSON.stringify(r.details || {}, null, 2)}</pre>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
        {!loading && data?.rows.length === 0 && <EmptyState icon={ScrollText} title="No audit entries" />}
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5 text-xs text-zinc-500">
            <span>Page {page} of {data.pages}</span>
            <div className="flex gap-1">
              <button className="btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /></button>
              <button className="btn-ghost btn-sm" disabled={page === data.pages} onClick={() => setPage(page + 1)}><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
