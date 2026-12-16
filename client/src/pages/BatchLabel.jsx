import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import JsBarcode from 'jsbarcode';
import { Printer, ArrowLeft } from 'lucide-react';
import { useApi } from '@/lib/api';
import QrCode, { publicBatchUrl } from '@/components/QrCode';
import { PageLoader, fmtDate, fmtNum } from '@/components/ui';

// Printable batch label (Code-128 barcode of the Batch ID + QR code to the public product page) — scannable by any USB barcode scanner into the search box
export default function BatchLabel() {
  const { id } = useParams();
  const { data: b, loading } = useApi(`/batches/${id}`);
  const svg = useRef(null);
  useEffect(() => {
    if (b && svg.current) JsBarcode(svg.current, b.batchCode, { format: 'CODE128', width: 2, height: 64, fontSize: 14, font: 'JetBrains Mono', margin: 0, background: '#ffffff', lineColor: '#000000' });
  }, [b]);
  if (loading || !b) return <PageLoader />;

  const rows = [['Product', `${b.product.name} (${b.product.sku})`], ['Manufactured at', b.manufacturedAt.name], ['Production date', fmtDate(b.productionDate)], ['Best before', fmtDate(b.expiryDate)], ['Batch quantity', `${fmtNum(b.quantity)} units`]];

  return (
    <div>
      <div className="no-print mb-6 flex items-center justify-between">
        <Link to={`/batches/${b.id}`} className="btn-ghost"><ArrowLeft size={14} />Back to batch</Link>
        <button className="btn" onClick={() => window.print()}><Printer size={14} />Print label</button>
      </div>
      <div className="mx-auto w-[420px] rounded-xl border-2 border-black bg-white p-6 text-black shadow-xl print:shadow-none">
        <div className="flex items-start justify-between border-b-2 border-black pb-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest">Batch traceability label</div>
            <div className="mt-1 font-mono text-xl font-bold">{b.batchCode}</div>
          </div>
          <div className="rounded border-2 border-black px-2 py-1 text-[10px] font-bold uppercase">{b.status.replace('_', ' ')}</div>
        </div>
        <div className="my-4 flex items-center justify-between gap-4">
          <svg ref={svg} />
          <div className="text-center"><QrCode value={publicBatchUrl(b.id)} size={96} /><div className="mt-1 text-[9px] font-semibold uppercase">Scan for product info</div></div>
        </div>
        <table className="w-full text-[12px]">
          <tbody>{rows.map(([k, v]) => <tr key={k} className="border-t border-black/20"><td className="py-1.5 pr-3 font-semibold">{k}</td><td className="py-1.5">{v}</td></tr>)}</tbody>
        </table>
        <div className="mt-3 border-t-2 border-black pt-2 text-center text-[10px]">Scan the QR with any phone camera to see where this product came from</div>
      </div>
    </div>
  );
}
