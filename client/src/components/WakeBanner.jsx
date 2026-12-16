import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

// Free hosting sleeps when unused; the first request can take ~50s. Say so instead of looking frozen.
export default function WakeBanner() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const on = (e) => setSlow(e.detail);
    window.addEventListener('api-slow', on);
    return () => window.removeEventListener('api-slow', on);
  }, []);
  if (!slow) return null;
  return (
    <div className="fixed left-1/2 top-4 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-[13px] font-medium text-amber-800 shadow-lg">
      <Loader2 size={14} className="animate-spin" />Waking up the server… the first load can take up to a minute.
    </div>
  );
}
