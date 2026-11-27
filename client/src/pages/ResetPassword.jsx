import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FormError, Spinner, useToast } from '@/components/ui';
import AuthShell from '@/components/AuthShell';

// Supabase puts a recovery session in the URL of the reset email link
export default function ResetPassword() {
  const nav = useNavigate();
  const toast = useToast();
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [pw, setPw] = useState({ a: '', b: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => { if (session) setReady(true); });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    const t = setTimeout(() => setInvalid((v) => v || !document.location.hash.includes('access_token')), 2500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function submit(e) {
    e.preventDefault(); setError('');
    if (pw.a.length < 8) return setError('Password must be at least 8 characters.');
    if (pw.a !== pw.b) return setError('Passwords do not match.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    setBusy(false);
    if (error) return setError(error.message);
    await supabase.auth.signOut();
    toast('Password updated — please sign in');
    nav('/login');
  }

  return (
    <AuthShell eyebrow="Account recovery" title="Set a new password" footer={<Link to="/login" className="font-semibold text-zinc-900 hover:underline">Back to sign in</Link>}>
      {!ready && !invalid && <div className="flex justify-center py-6"><Spinner size={20} /></div>}
      {!ready && invalid && <FormError error="This reset link is invalid or has expired. Request a new one from the sign-in page." />}
      {ready && (
        <form onSubmit={submit} className="space-y-4">
          <FormError error={error} />
          <label className="block"><span className="label">New password</span><input className="input" type="password" required minLength={8} autoFocus value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></label>
          <label className="block"><span className="label">Confirm new password</span><input className="input" type="password" required minLength={8} value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></label>
          <button className="btn w-full py-3" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />}Update password</button>
        </form>
      )}
    </AuthShell>
  );
}
