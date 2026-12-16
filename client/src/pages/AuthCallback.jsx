import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui';

// Google sends people back here. Go to the app, or to onboarding if they have no workspace yet.
export default function AuthCallback() {
  const nav = useNavigate();
  const { reload } = useAuth();
  const [error, setError] = useState('');
  useEffect(() => {
    let tries = 0;
    const check = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        if (++tries < 20) return setTimeout(check, 250);
        return setError('Google sign-in did not finish. Please try again.');
      }
      const problem = await reload();
      if (problem === 'NOT_REGISTERED') return nav('/onboarding', { replace: true });
      if (problem) { await supabase.auth.signOut(); return setError(problem); }
      nav('/', { replace: true });
    };
    check();
  }, []); // eslint-disable-line
  return (
    <div className="grid h-screen place-items-center p-6 text-center">
      {error ? <div><p className="text-[14px] text-red-600">{error}</p><a href="/login" className="btn mt-4 inline-flex">Back to sign in</a></div>
        : <div className="flex items-center gap-2 text-[14px] text-zinc-500"><Spinner />Signing you in…</div>}
    </div>
  );
}
