import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, User, Loader2, ArrowRight } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { FormError, Spinner } from '@/components/ui';
import AuthLayout, { AuthHeading, TextField } from '@/components/AuthLayout';

// First visit after Google sign-up: create the company workspace (or join the one you were invited to)
export default function Onboarding() {
  const nav = useNavigate();
  const { reload } = useAuth();
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({ companyName: '', industry: '', name: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function finish() {
    const problem = await reload();
    if (problem) throw new Error(problem);
    nav('/', { replace: true });
  }

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return nav('/login', { replace: true });
      try {
        const { data: d } = await api.get('/auth/onboarding');
        if (d.registered) return finish();
        if (d.invitedTo) { await api.post('/auth/onboarding', {}); return finish(); }
        setInfo(d); setForm((f) => ({ ...f, name: d.name }));
      } catch (e) { setError(errMsg(e)); setInfo({ email: '' }); }
    })();
  }, []); // eslint-disable-line

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.post('/auth/onboarding', form); await finish(); }
    catch (err) { setError(errMsg(err)); setBusy(false); }
  }

  if (!info) return <div className="grid h-screen place-items-center"><Spinner size={22} /></div>;
  return (
    <AuthLayout footer={<>Signed in as {info.email}. <button className="font-semibold underline" onClick={async () => { await supabase.auth.signOut(); nav('/login'); }}>Use another account</button></>}>
      <form onSubmit={submit} className="animate-in">
        <AuthHeading eyebrow="One last step" title="Set up your company" sub="This creates your private TraceIQ workspace. You will be its Administrator. If your company already uses TraceIQ, ask your admin to invite this email instead." />
        <div className="space-y-4">
          <FormError error={error} />
          <TextField label="Your full name" icon={User} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <TextField label="Company name" icon={Building2} required autoFocus placeholder="e.g. Shree Ganesh Dairy" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
          <TextField label="Industry (optional)" placeholder="e.g. Dairy, Pharma, FMCG" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
          <button className="btn h-12 w-full text-[14.5px]" disabled={busy}>
            {busy ? <><Loader2 size={16} className="animate-spin" />Creating workspace…</> : <>Create workspace<ArrowRight size={16} /></>}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}
