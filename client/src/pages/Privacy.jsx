import { Link } from 'react-router-dom';

// Plain privacy policy (needed for Google sign-in)
export default function Privacy() {
  return (
    <div className="force-light min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-2xl px-6 py-12 text-[14px] leading-relaxed">
        <Link to="/home" className="text-[13px] font-semibold text-zinc-500 hover:text-zinc-900">← TraceIQ</Link>
        <h1 className="mt-4 text-[28px] font-bold tracking-tight">Privacy policy</h1>
        <p className="mt-1 text-zinc-500">Last updated: December 2026</p>
        <h2 className="mt-8 font-bold">What we collect</h2>
        <p className="mt-2">When you sign in (with email or Google) we store your name and email address, and the company workspace you belong to. Your company also stores its own supply chain records in TraceIQ: products, batches, locations, shipments, quality checks and recalls.</p>
        <h2 className="mt-6 font-bold">How we use it</h2>
        <p className="mt-2">Only to run TraceIQ for you: signing you in, showing your company's data, and sending you account and alert emails (for example a failed quality check or a recall). We do not sell your data or use it for advertising.</p>
        <h2 className="mt-6 font-bold">Google sign-in</h2>
        <p className="mt-2">If you use Google sign-in, we only receive your name, email address and profile picture from Google. We do not access your Gmail, Drive or any other Google data.</p>
        <h2 className="mt-6 font-bold">Who can see your data</h2>
        <p className="mt-2">Only people in your own company workspace, based on the role your administrator gives them. The public product page opened by a QR code shows only basic product facts (origin, dates, check results and recall status) — never people or internal notes.</p>
        <h2 className="mt-6 font-bold">Where it is stored</h2>
        <p className="mt-2">Data is stored with our hosting providers (Supabase, Render and Vercel) over encrypted connections.</p>
        <h2 className="mt-6 font-bold">Deleting your data</h2>
        <p className="mt-2">Email <a className="font-semibold underline" href="mailto:piyushsolanki381@gmail.com">piyushsolanki381@gmail.com</a> to have your account or your company's workspace deleted.</p>
      </div>
    </div>
  );
}
