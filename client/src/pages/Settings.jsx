import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, KV, Badge, Field, FormError, fmtDate, human, useToast } from '@/components/ui';

export default function Settings() {
  const { user } = useAuth();
  const toast = useToast();
  const [pw, setPw] = useState({ a: '', b: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function change(e) {
    e.preventDefault(); setError('');
    if (pw.a !== pw.b) return setError('Passwords do not match');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    setBusy(false);
    if (error) return setError(error.message);
    setPw({ a: '', b: '' }); toast('Password updated');
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile & settings" description="Your account details and security." />
      <div className="card mb-6">
        <div className="mb-5 flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-zinc-900 text-lg font-semibold text-zinc-50">{user.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</div>
          <div><div className="text-base font-semibold">{user.name}</div><div className="text-[13px] text-zinc-500">{user.email}</div></div>
        </div>
        <KV items={[['Role', human(user.role)], ['Status', <Badge value="ACTIVE" />], ['Member since', fmtDate(user.createdAt)]]} />
      </div>
      <form onSubmit={change} className="card">
        <div className="card-title">Change password</div>
        <p className="mb-5 mt-1 text-[13px] text-zinc-500">Use at least 8 characters.</p>
        <FormError error={error} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="New password"><input className="input" type="password" minLength={8} required value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></Field>
          <Field label="Confirm password"><input className="input" type="password" minLength={8} required value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></Field>
        </div>
        <div className="mt-5 flex justify-end"><button className="btn" disabled={busy}>Update password</button></div>
      </form>
    </div>
  );
}
