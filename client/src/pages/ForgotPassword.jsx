import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, MailCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { FormError } from '@/components/ui';
import AuthShell from '@/components/AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) setError(error.message.includes('rate') ? 'Too many emails sent. Please wait a few minutes and try again.' : error.message);
    else setSent(true);
  }

  return (
    <AuthShell eyebrow="Account recovery" title={sent ? 'Check your email' : 'Forgot your password?'}
      subtitle={sent ? `If ${email} has an account, a reset link is on its way. It expires in 1 hour.` : 'Enter your work email and we will send you a link to set a new password.'}
      footer={<Link to="/login" className="font-semibold text-zinc-900 hover:underline">Back to sign in</Link>}>
      {sent ? (
        <div className="flex items-start gap-3 rounded-2xl bg-zinc-100 p-4 text-[13px] text-zinc-600"><MailCheck size={18} className="mt-0.5 shrink-0" />Did not get it? Check spam, or try again in a minute.</div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <FormError error={error} />
          <label className="block"><span className="label">Work email</span><input className="input" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></label>
          <button className="btn w-full py-3" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />}Send reset link</button>
        </form>
      )}
    </AuthShell>
  );
}
