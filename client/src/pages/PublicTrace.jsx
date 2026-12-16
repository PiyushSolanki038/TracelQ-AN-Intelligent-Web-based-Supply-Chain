import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { ShieldCheck, ShieldAlert, AlertTriangle, Factory, Warehouse, Store, CalendarDays, Loader2 } from 'lucide-react';

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const ICON = { Made: Factory, Stored: Warehouse, Delivered: Store };

const STATUS = {
  OK: { icon: ShieldCheck, cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', title: 'Safe to use', text: 'This batch passed its checks and has no open safety issues.' },
  UNDER_REVIEW: { icon: AlertTriangle, cls: 'bg-amber-50 text-amber-800 border-amber-200', title: 'Under review', text: 'The maker is checking this batch. Contact them before using it.' },
  RECALLED: { icon: ShieldAlert, cls: 'bg-red-50 text-red-800 border-red-200', title: 'Recalled — do not use', text: 'This batch has been recalled. Stop using it and return it to the store.' },
};

// Public product passport — opened by scanning the QR code on the pack. No login.
export default function PublicTrace() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    axios.get(`${import.meta.env.VITE_API_URL}/public/batch/${id}`)
      .then((r) => setD(r.data))
      .catch((e) => setError(e.response?.data?.message || 'Could not load this product. Try again in a minute.'));
  }, [id]);

  if (error) return <Shell><p className="py-16 text-center text-[14px] text-zinc-500">{error}</p></Shell>;
  if (!d) return <Shell><div className="flex items-center justify-center gap-2 py-16 text-[14px] text-zinc-500"><Loader2 size={16} className="animate-spin" />Loading product…</div></Shell>;

  const st = STATUS[d.expired && d.safety === 'OK' ? 'UNDER_REVIEW' : d.safety];
  const Icon = st.icon;
  return (
    <Shell>
      <div className="text-[12px] font-semibold uppercase tracking-wider text-zinc-400">{d.company}</div>
      <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight">{d.product}</h1>
      <div className="mt-1 font-mono text-[13px] text-zinc-500">Batch {d.batchCode}</div>

      <div className={`mt-5 flex gap-3 rounded-2xl border p-4 ${st.cls}`}>
        <Icon size={22} className="mt-0.5 shrink-0" />
        <div>
          <div className="text-[15px] font-bold">{d.expired && d.safety === 'OK' ? 'Past its expiry date' : st.title}</div>
          <div className="mt-0.5 text-[13px]">{d.expired && d.safety === 'OK' ? 'Do not use this product after the expiry date.' : st.text}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Info label="Made on" value={fmt(d.productionDate)} />
        <Info label="Best before" value={fmt(d.expiryDate)} />
        <Info label="Made at" value={d.madeAt} />
        <Info label="Quality checks" value={d.checks.total ? `${d.checks.passed} of ${d.checks.total} passed` : 'Not checked yet'} />
      </div>

      <h2 className="mt-7 text-[13px] font-bold uppercase tracking-wider text-zinc-500">Its journey</h2>
      <ol className="mt-3">
        {d.journey.map((j, i) => {
          const I = ICON[j.step] || CalendarDays;
          return (
            <li key={i} className="relative flex gap-3 pb-5">
              {i < d.journey.length - 1 && <span className="absolute left-[17px] top-9 h-[calc(100%-28px)] w-px bg-zinc-200" />}
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-900 text-white"><I size={16} /></span>
              <div>
                <div className="text-[14px] font-semibold">{j.step} · {j.place}</div>
                <div className="text-[12px] text-zinc-500">{fmt(j.at)}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </Shell>
  );
}

const Info = ({ label, value }) => (
  <div className="rounded-xl border border-zinc-200 bg-white p-3">
    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">{label}</div>
    <div className="mt-1 text-[14px] font-semibold text-zinc-900">{value}</div>
  </div>
);

function Shell({ children }) {
  return (
    <div className="force-light min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-md px-5 py-8">
        <div className="mb-6 flex items-center gap-2 text-[13px] font-semibold text-zinc-500">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">T</span>Verified by TraceIQ
        </div>
        {children}
        <p className="mt-8 text-center text-[11px] text-zinc-400">This information comes from the maker's supply chain records.</p>
      </div>
    </div>
  );
}
