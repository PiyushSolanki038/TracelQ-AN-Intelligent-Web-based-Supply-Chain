import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Timer, Truck, ClipboardCheck, ShieldAlert, Lightbulb, Mail, FileDown, Printer } from 'lucide-react';
import { api, errMsg, useApi, downloadXlsx } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, PageLoader, StatCard, EmptyState, useToast, Spinner } from '@/components/ui';

const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);
const TONE = { red: 'border-red-200 bg-red-50 text-red-800', amber: 'border-amber-200 bg-amber-50 text-amber-800', green: 'border-emerald-200 bg-emerald-50 text-emerald-800' };

export default function Analytics() {
  const { data: a, loading, error } = useApi('/analytics');
  const { hasRole } = useAuth();
  const toast = useToast();
  const [sending, setSending] = useState(false);

  async function emailMe() {
    setSending(true);
    try { await api.post('/analytics/email-summary'); toast('Summary emailed to all admins'); } catch (e) { toast(errMsg(e), 'error'); }
    setSending(false);
  }
  function exportExcel() {
    downloadXlsx(a.factories.map((f) => ({ Site: f.name, Batches: f.batches, Checks: f.checks, FailedChecks: f.failedChecks, DefectCases: f.defects, ProblemRatePct: f.problemRate })), 'site-risk');
  }

  if (loading) return <PageLoader />;
  if (error || !a) return <div className="card"><EmptyState title="Could not load analytics" text={error} /></div>;

  return (
    <div>
      <PageHeader title="Analytics" description="How your supply chain is performing, and where the problems come from."
        action={<div className="no-print flex gap-2">
          <button className="btn-ghost" onClick={() => window.print()}><Printer size={14} />PDF</button>
          <button className="btn-ghost" onClick={exportExcel}><FileDown size={14} />Excel</button>
          {hasRole('ADMIN') && <button className="btn" onClick={emailMe} disabled={sending}>{sending ? <Spinner size={14} /> : <Mail size={14} />}Email summary</button>}
        </div>} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Avg delivery time" value={a.kpis.avgDeliveryDays === null ? '—' : `${a.kpis.avgDeliveryDays} d`} icon={Timer} hint="Dispatch → delivered" />
        <StatCard label="On-time delivery" value={pct(a.kpis.onTimeRate)} icon={Truck} hint="Delivered by expected date" />
        <StatCard label="QC pass rate" value={pct(a.kpis.passRate)} icon={ClipboardCheck} hint={`${a.totals.inspections} inspections`} />
        <StatCard label="Recall rate" value={`${a.kpis.recallRate}%`} icon={ShieldAlert} hint={`of ${a.totals.batches} batches`} />
      </div>

      <div className="card mb-6">
        <div className="card-title mb-3 flex items-center gap-2"><Lightbulb size={15} />Smart insights</div>
        <div className="space-y-2">
          {a.insights.map((i, k) => <div key={k} className={`rounded-xl border px-4 py-3 text-[13px] font-medium ${TONE[i.tone]}`}>{i.text}</div>)}
        </div>
      </div>

      <div className="card mb-6">
        <div className="card-title mb-4">Batches and defect cases per week (last 12 weeks)</div>
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={a.perWeek}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
              <XAxis dataKey="week" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="batches" name="Batches made" fill="#ea580c" radius={[4, 4, 0, 0]} />
              <Bar dataKey="defects" name="Defect cases" fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RiskTable title="Problem rate by factory / site" rows={a.factories} />
        <RiskTable title="Problem rate by product" rows={a.products} />
      </div>
    </div>
  );
}

function RiskTable({ title, rows }) {
  return (
    <div className="card">
      <div className="card-title mb-1">{title}</div>
      <p className="mb-3 text-[12px] text-zinc-500">Failed checks + defect cases, per 100 batches. Higher = look here first.</p>
      {!rows.length ? <p className="py-6 text-center text-[13px] text-zinc-400">No data yet</p> : (
        <table className="w-full text-[13px]">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-zinc-400"><th className="py-2">Name</th><th className="text-right">Batches</th><th className="text-right">Problems</th><th className="w-36 pl-4">Rate</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-zinc-100">
                <td className="py-2.5 font-medium">{r.name}</td>
                <td className="text-right">{r.batches}</td>
                <td className="text-right">{r.failedChecks + r.defects}</td>
                <td className="pl-4">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-zinc-100"><div className={`h-1.5 rounded-full ${r.problemRate >= 30 ? 'bg-red-500' : r.problemRate >= 10 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, r.problemRate)}%` }} /></div>
                    <span className="w-9 text-right text-[12px] font-semibold">{r.problemRate}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
