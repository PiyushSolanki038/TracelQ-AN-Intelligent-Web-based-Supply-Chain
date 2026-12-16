import { useState } from 'react';
import { Plus, Users as UsersIcon, UserCheck, X, Clock } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { PageHeader, DataTable, Modal, ModalFooter, Field, FormError, Badge, EmptyState, fmtDate, human, timeAgo, useToast, useConfirm } from '@/components/ui';
import { ROLES as ROLE_META } from '@/lib/roles';

const ROLES = [
  ['ADMIN', 'Full access, users, locations and audit logs'],
  ['PRODUCTION_MANAGER', 'Products, batches and production'],
  ['WAREHOUSE_MANAGER', 'Receipts, dispatch and transfers'],
  ['DISTRIBUTOR', 'Incoming batches and onward distribution'],
  ['QUALITY_INSPECTOR', 'Inspections, holds, defects and recalls'],
];
const empty = { name: '', email: '', password: '', role: 'WAREHOUSE_MANAGER', locationId: '' };

export default function Users() {
  const toast = useToast();
  const confirm = useConfirm();
  const [approve, setApprove] = useState(null);
  const { user: me } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('invite'); // invite by email, or create with a password
  const [inviteLink, setInviteLink] = useState('');
  const { data, loading, reload } = useApi('/users');
  const { data: locations } = useApi(open ? '/locations' : null);
  const { data: locs } = useApi('/locations');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (mode === 'invite') {
        const { password, ...rest } = form; // eslint-disable-line no-unused-vars
        const { data: r } = await api.post('/users/invite', { ...rest, locationId: form.locationId || undefined });
        if (r.emailed) { toast(`Invite emailed to ${form.email}`); setOpen(false); }
        else setInviteLink(r.inviteLink); // email not set up: show the link to share by hand
      } else {
        await api.post('/users', { ...form, locationId: form.locationId || undefined }); toast('User created'); setOpen(false);
      }
      setForm(empty); reload();
    }
    catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  async function doApprove(e) {
    e.preventDefault();
    try { await api.post(`/users/${approve.id}/approve`, { role: approve.role, locationId: approve.locationId || null }); toast(`${approve.name} approved`); setApprove(null); reload(); }
    catch (err) { toast(errMsg(err), 'error'); }
  }
  async function reject(u) {
    if (!(await confirm({ title: `Reject ${u.name}?`, message: 'The request and its login will be deleted.', confirmLabel: 'Reject request', danger: true }))) return;
    try { await api.post(`/users/${u.id}/reject`); toast('Request rejected'); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }
  const pending = (data || []).filter((u) => u.pending);
  const members = (data || []).filter((u) => !u.pending);

  async function update(u, body, msg) {
    try { await api.patch(`/users/${u.id}`, body); toast(msg); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  }

  return (
    <div>
      <PageHeader title="Users & Roles" description={`Add your employees and choose what each person can do in ${me?.company?.name || "your company"}.`}
        action={<button className="btn" onClick={() => { setError(''); setInviteLink(''); setOpen(true); }}><Plus size={15} />Add employee</button>} />
      {pending.length > 0 && (
        <div className="mb-6 rounded-3xl bg-brand-50 p-1.5">
          <div className="flex items-center gap-2 px-4 py-3 text-[13px] font-bold text-brand-700"><Clock size={15} />{pending.length} access request{pending.length > 1 ? 's' : ''} waiting for approval</div>
          <div className="space-y-1.5">
            {pending.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface px-5 py-4">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-zinc-100 text-[13px] font-bold">{u.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{u.name} <span className="font-normal text-zinc-500">· {u.email}</span></div>
                  <div className="text-[12.5px] text-zinc-500">Requested <b style={{ color: ROLE_META[u.role]?.color }}>{ROLE_META[u.role]?.label}</b> · {timeAgo(u.createdAt)}{u.requestNote && ` · “${u.requestNote}”`}</div>
                </div>
                <button className="btn-ghost btn-sm" onClick={() => reject(u)}><X size={13} />Reject</button>
                <button className="btn btn-sm" onClick={() => setApprove({ id: u.id, name: u.name, role: u.role, locationId: '' })}><UserCheck size={13} />Review & approve</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <DataTable loading={loading} rows={members} empty={<EmptyState icon={UsersIcon} title="No users" />} columns={[
        { key: 'name', label: 'User', render: (u) => (
          <div className="flex items-center gap-3">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600">{u.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}</div>
            <div><div className="font-medium text-zinc-900">{u.name}{u.id === me.id && <span className="ml-1.5 text-[11px] text-zinc-400">(you)</span>}</div><div className="text-xs text-zinc-500">{u.email}</div></div>
          </div>) },
        { key: 'role', label: 'Role', render: (u) => u.id === me.id ? human(u.role) : (
          <select className="input w-48 py-1.5 text-xs" value={u.role} onChange={(e) => update(u, { role: e.target.value }, 'Role updated')}>
            {ROLES.map(([r]) => <option key={r} value={r}>{human(r)}</option>)}
          </select>) },
        { key: 'location', label: 'Location scope', render: (u) => ['DISTRIBUTOR', 'WAREHOUSE_MANAGER'].includes(u.role) ? (
          <select className="input w-52 py-1.5 text-xs" value={u.locationId || ''} onChange={(e) => update(u, { locationId: e.target.value || null }, 'Location updated')}>
            <option value="">All locations</option>{(locs || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>) : <span className="text-zinc-400">All locations</span> },
        { key: 'createdAt', label: 'Joined', render: (u) => fmtDate(u.createdAt) },
        { key: 'isActive', label: 'Status', render: (u) => u.id === me.id ? <Badge value="ACTIVE" /> : (
          <button onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? 'User disabled' : 'User enabled')}>
            <Badge value={u.isActive ? 'ACTIVE' : 'CLOSED'} tone={u.isActive ? 'green' : 'zinc'} />
          </button>) },
      ]} />

      <Modal open={!!approve} title={`Approve ${approve?.name || ''}`} description="Confirm the role and the site this person works at." onClose={() => setApprove(null)}>
        {approve && (
          <form onSubmit={doApprove} className="space-y-4">
            <Field label="Role"><select className="input" value={approve.role} onChange={(e) => setApprove({ ...approve, role: e.target.value })}>{ROLES.map(([r]) => <option key={r} value={r}>{human(r)}</option>)}</select></Field>
            <Field label="Assigned location" hint="Warehouse managers and distributors will only see this site"><select className="input" value={approve.locationId} onChange={(e) => setApprove({ ...approve, locationId: e.target.value })}>
              <option value="">All locations</option>{(locs || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
            <ModalFooter onCancel={() => setApprove(null)} submitLabel="Approve access" />
          </form>
        )}
      </Modal>

      <Modal open={open} title="Add employee" description={mode === 'invite' ? 'We email them an invite link. They choose their own password, or sign in with Google using this email.' : 'They sign in with this email and temporary password. Share it with them securely.'} onClose={() => setOpen(false)}>
        {inviteLink ? (
          <div className="space-y-3">
            <p className="text-[13px] text-zinc-600">Invite created. Email is not set up on the server yet, so share this one-time link with them yourself (WhatsApp, email…):</p>
            <textarea readOnly className="input h-24 font-mono text-[11px]" value={inviteLink} onFocus={(e) => e.target.select()} />
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(inviteLink).then(() => toast('Link copied'))}>Copy link</button>
              <button className="btn" onClick={() => setOpen(false)}>Done</button>
            </div>
          </div>
        ) : (
        <form onSubmit={save} className="space-y-4">
          <FormError error={error} />
          <div className="flex rounded-lg border border-zinc-200 p-1 text-[13px] font-semibold">
            {[['invite', 'Send email invite'], ['password', 'Set a password']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setMode(v)} className={`flex-1 rounded-md py-1.5 transition ${mode === v ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-900'}`}>{l}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Full name"><input className="input" required value={form.name} onChange={set('name')} /></Field>
            <Field label="Email"><input className="input" type="email" required value={form.email} onChange={set('email')} /></Field>
          </div>
          {mode === 'password' && <Field label="Temporary password" hint="At least 8 characters"><input className="input" type="password" minLength={8} required value={form.password} onChange={set('password')} /></Field>}
          <Field group label="Role">
            <div className="space-y-1.5">
              {ROLES.map(([r, d]) => (
                <label key={r} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 transition ${form.role === r ? 'border-brand-500 bg-brand-50/50' : 'border-zinc-200 hover:bg-zinc-50'}`}>
                  <input type="radio" className="mt-1 accent-brand-600" checked={form.role === r} onChange={() => setForm({ ...form, role: r })} />
                  <div><div className="text-[13px] font-medium">{human(r)}</div><div className="text-xs text-zinc-500">{d}</div></div>
                </label>
              ))}
            </div>
          </Field>
          <Field label="Assigned location" hint="Warehouse managers and distributors only see shipments and stock for this location">
            <select className="input" value={form.locationId} onChange={set('locationId')}><option value="">None</option>{(locations || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          </Field>
          <ModalFooter onCancel={() => setOpen(false)} busy={busy} submitLabel={mode === 'invite' ? 'Send invite' : 'Create user'} />
        </form>
        )}
      </Modal>
    </div>
  );
}
