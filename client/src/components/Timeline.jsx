import { Link } from 'react-router-dom';
import { Factory, Truck, PackageCheck, PauseCircle, PlayCircle, ClipboardCheck, ShieldAlert, ArrowRightLeft, PackageX } from 'lucide-react';
import { Badge, fmtDateTime, fmtNum } from './ui';

const ICON = {
  CREATED: [Factory, 'bg-violet-100 text-violet-600'], DISPATCHED: [Truck, 'bg-blue-100 text-blue-600'],
  RECEIVED: [PackageCheck, 'bg-emerald-100 text-emerald-600'], HOLD: [PauseCircle, 'bg-amber-100 text-amber-600'],
  RELEASED: [PlayCircle, 'bg-emerald-100 text-emerald-600'], TRANSFERRED: [ArrowRightLeft, 'bg-sky-100 text-sky-600'],
  ADJUSTED: [PackageX, 'bg-orange-100 text-orange-600'],
};
const TITLE = { CREATED: 'Batch created', DISPATCHED: 'Dispatched', RECEIVED: 'Received', HOLD: 'Placed on hold', RELEASED: 'Hold released', TRANSFERRED: 'Transferred', ADJUSTED: 'Stock written off' };

// items: [{ kind: 'movement'|'inspection'|'defect', at, ...record }]
export default function Timeline({ items }) {
  if (!items.length) return <div className="py-6 text-center text-[13px] text-zinc-400">No events recorded yet.</div>;
  return (
    <ol className="relative">
      {items.map((e, i) => {
        let Icon, cls, title, sub, extra;
        if (e.kind === 'inspection') {
          Icon = ClipboardCheck; cls = e.result === 'FAILED' ? 'bg-red-100 text-red-600' : e.result === 'PASSED' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600';
          title = 'Quality inspection'; sub = `${e.inspector?.name || ''}${e.notes ? ` · ${e.notes}` : ''}`; extra = <Badge value={e.result} />;
        } else if (e.kind === 'defect') {
          Icon = ShieldAlert; cls = 'bg-red-100 text-red-600';
          title = <>Defect case <Link to={`/defects/${e.id}`} className="mono text-brand-600 hover:underline">{e.caseCode}</Link> opened</>;
          sub = `${e.defectType} · ${e.description}`; extra = <Badge value={e.severity} />;
        } else {
          [Icon, cls] = ICON[e.eventType] || ICON.ADJUSTED;
          title = <>{TITLE[e.eventType]} <span className="font-normal text-zinc-500">· {fmtNum(e.quantity)} units</span></>;
          const route = e.fromLocation?.name && e.toLocation?.name ? `${e.fromLocation.name} → ${e.toLocation.name}` : e.toLocation?.name;
          sub = [route, e.note && !(route && e.note.includes(e.toLocation?.name)) ? e.note : null].filter(Boolean).join(' · ');
          extra = e.shipment && <Link to={`/shipments/${e.shipment.id || e.shipmentId}`} className="mono text-xs text-brand-600 hover:underline">{e.shipment.shipmentCode}</Link>;
        }
        return (
          <li key={`${e.kind}-${e.id}`} className="relative flex gap-4 pb-6 last:pb-0">
            {i < items.length - 1 && <span className="absolute left-[15px] top-9 h-[calc(100%-28px)] w-px bg-zinc-200" />}
            <div className={`z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ring-4 ring-white ${cls}`}><Icon size={15} /></div>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13px] font-medium text-zinc-900">{title}</div>
                <div className="flex items-center gap-2">{extra}<span className="text-xs text-zinc-400">{fmtDateTime(e.at || e.timestamp)}</span></div>
              </div>
              {sub && <div className="mt-0.5 text-xs text-zinc-500">{sub}</div>}
              {e.user && <div className="mt-0.5 text-[11px] text-zinc-400">by {e.user.name}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
