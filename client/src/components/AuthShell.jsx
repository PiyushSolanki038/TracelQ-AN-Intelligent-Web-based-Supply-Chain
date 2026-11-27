import AuthLayout, { AuthHeading } from './AuthLayout';
import { KeyRound } from 'lucide-react';

// Forgot / reset password screens share the sign-in frame
export default function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  const aside = (
    <>
      <div className="text-[13px] font-bold uppercase tracking-[0.14em] text-white/80">Account recovery</div>
      <div className="m-auto grid h-40 w-40 place-items-center rounded-[40px] bg-white text-[#ff5a1f] shadow-[0_40px_80px_-30px_rgba(80,20,0,0.55)]"><KeyRound size={64} strokeWidth={1.6} /></div>
      <p className="max-w-sm text-[22px] font-bold leading-[1.2] tracking-[-0.03em] text-white">We will get you back to your batches in a minute.</p>
    </>
  );
  return (
    <AuthLayout aside={aside}>
      <AuthHeading eyebrow={eyebrow} title={title} sub={subtitle} />
      {children}
      {footer && <div className="mt-8 text-center text-[13px] text-zinc-500">{footer}</div>}
    </AuthLayout>
  );
}
