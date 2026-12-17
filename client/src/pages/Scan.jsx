import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine, Camera, Keyboard, Loader2 } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { PageHeader } from '@/components/ui';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/* Mobile scan mode: point the phone camera at a batch QR code or barcode
   and jump straight to that batch (to receive, inspect, hold, trace…). */
export default function Scan() {
  const nav = useNavigate();
  const scanner = useRef(null);
  const handled = useRef(false);
  const [status, setStatus] = useState('starting'); // starting | scanning | looking | error
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');

  async function open(text) {
    if (handled.current) return;
    handled.current = true;
    setStatus('looking');
    try {
      try { await scanner.current?.stop(); } catch { /* not running */ }
      scanner.current = null;
      const id = text.match(UUID)?.[0]; // QR code holds the public link with the batch id
      if (id) return nav(`/batches/${id}`);
      const { data } = await api.get(`/batches/code/${encodeURIComponent(text.trim().toUpperCase())}`); // barcode holds the batch code
      nav(`/batches/${data.id}`);
    } catch (e) {
      setError(`"${text}" — ${errMsg(e)}`); setStatus('scanning'); handled.current = false;
    }
  }

  useEffect(() => {
    let stopped = false;
    (async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode');
        if (stopped) return;
        const s = new Html5Qrcode('scan-view', { formatsToSupport: [F.QR_CODE, F.CODE_128], verbose: false });
        scanner.current = s;
        await s.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 250 } }, (text) => open(text), () => {});
        setStatus('scanning');
      } catch (e) {
        setStatus('error');
        setError(String(e?.message || e).toLowerCase().includes('permission') ? 'Camera permission was blocked. Allow camera access in your browser settings, or type the Batch ID below.' : 'Could not start the camera on this device. Type the Batch ID below instead.');
      }
    })();
    return () => {
      stopped = true;
      // stop() throws (not just rejects) if the camera never started — never let that crash the app
      try { const p = scanner.current?.stop(); p?.catch?.(() => {}); } catch { /* camera was not running */ }
    };
  }, []); // eslint-disable-line

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={<span className="flex items-center gap-2"><ScanLine size={22} />Scan a batch</span>} description="Point your phone camera at the QR code or barcode on a batch label." />
      <div className="card overflow-hidden p-0">
        <div id="scan-view" className="aspect-square w-full bg-zinc-900" />
        <div className="flex items-center gap-2 px-4 py-3 text-[13px] text-zinc-600">
          {status === 'starting' && <><Loader2 size={14} className="animate-spin" />Starting camera…</>}
          {status === 'scanning' && <><Camera size={14} />Looking for a code…</>}
          {status === 'looking' && <><Loader2 size={14} className="animate-spin" />Opening batch…</>}
          {status === 'error' && <span className="text-amber-700">Camera not available</span>}
        </div>
      </div>
      {error && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">{error}</p>}
      <form className="card mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); handled.current = false; manual && open(manual); }}>
        <div className="relative flex-1">
          <Keyboard size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input className="input pl-9 mono" placeholder="TRQ-BAT-2026-001" value={manual} onChange={(e) => setManual(e.target.value)} />
        </div>
        <button className="btn">Open</button>
      </form>
    </div>
  );
}
