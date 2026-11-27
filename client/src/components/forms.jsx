import { useState } from 'react';
import { Paperclip, Check } from 'lucide-react';
import { api, errMsg, useApi } from '@/lib/api';
import { Modal, ModalFooter, Field, FormError, useToast } from './ui';

const CHECKLIST = ['Packaging intact', 'Labels & batch code correct', 'Weight within tolerance', 'No contamination / foreign matter', 'Temperature log OK'];

const toBase64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = rej;
  r.readAsDataURL(file);
});

export function InspectionForm({ open, onClose, batchId, onSaved }) {
  const toast = useToast();
  const { data: batches } = useApi(batchId ? null : '/batches');
  const [form, setForm] = useState({ batchId: batchId || '', result: 'PASSED', notes: '' });
  const [checks, setChecks] = useState(Object.fromEntries(CHECKLIST.map((c) => [c, true])));
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = {
        batchId: form.batchId, result: form.result, notes: form.notes || undefined,
        checklist: CHECKLIST.map((item) => ({ item, ok: checks[item] })),
      };
      if (file) body.attachment = { name: file.name, type: file.type || 'application/octet-stream', base64: await toBase64(file) };
      await api.post('/inspections', body);
      toast(form.result === 'FAILED' ? 'Inspection recorded — batch placed on hold' : 'Inspection recorded');
      onSaved?.(); onClose();
    } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }

  const results = [
    { v: 'PASSED', label: 'Passed', cls: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
    { v: 'NEEDS_REVIEW', label: 'Needs review', cls: 'border-amber-500 bg-amber-50 text-amber-800' },
    { v: 'FAILED', label: 'Failed', cls: 'border-red-500 bg-red-50 text-red-700' },
  ];

  return (
    <Modal open={open} onClose={onClose} width="max-w-xl" title="Record quality inspection" description="A failed result automatically places the batch on hold and blocks dispatch.">
      <form onSubmit={save} className="space-y-4">
        <FormError error={error} />
        {!batchId && (
          <Field label="Batch">
            <select className="input" required value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })}>
              <option value="">Select a batch…</option>
              {(batches || []).map((b) => <option key={b.id} value={b.id}>{b.batchCode} — {b.product.name}</option>)}
            </select>
          </Field>
        )}
        <Field group label="Checklist">
          <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
            {CHECKLIST.map((c) => (
              <label key={c} className="flex cursor-pointer items-center justify-between px-3 py-2 text-[13px] hover:bg-zinc-50">
                {c}
                <button type="button" onClick={() => setChecks({ ...checks, [c]: !checks[c] })}
                  className={`grid h-5 w-5 place-items-center rounded-md border transition ${checks[c] ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-zinc-300 bg-surface'}`}>
                  {checks[c] && <Check size={13} strokeWidth={3} />}
                </button>
              </label>
            ))}
          </div>
        </Field>
        <Field group label="Outcome">
          <div className="grid grid-cols-3 gap-2">
            {results.map((r) => (
              <button type="button" key={r.v} onClick={() => setForm({ ...form, result: r.v })}
                className={`rounded-lg border-2 py-2 text-[13px] font-medium transition ${form.result === r.v ? r.cls : 'border-zinc-200 text-zinc-600 hover:border-zinc-300'}`}>{r.label}</button>
            ))}
          </div>
        </Field>
        <Field label="Notes"><textarea rows={3} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Observations, sample sizes, deviations…" /></Field>
        <Field group label="Attachment (optional)" hint="Certificate, lab report or photo · max 5 MB">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zinc-300 px-3 py-2.5 text-[13px] text-zinc-500 hover:border-brand-500 hover:text-brand-600">
            <Paperclip size={14} />{file ? file.name : 'Choose a file'}
            <input type="file" className="hidden" onChange={(e) => setFile(e.target.files[0])} />
          </label>
        </Field>
        <ModalFooter onCancel={onClose} busy={busy} submitLabel="Save inspection" danger={form.result === 'FAILED'} />
      </form>
    </Modal>
  );
}

export function DefectForm({ open, onClose, batchId, onSaved }) {
  const toast = useToast();
  const { data: batches } = useApi(batchId ? null : '/batches');
  const [form, setForm] = useState({ batchId: batchId || '', defectType: '', severity: 'HIGH', description: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const { data } = await api.post('/defects', form); toast(`Defect case ${data.caseCode} opened`); onSaved?.(data); onClose(); }
    catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  return (
    <Modal open={open} onClose={onClose} title="Open defect case" description="The batch will be marked defective and can no longer be shipped.">
      <form onSubmit={save} className="space-y-4">
        <FormError error={error} />
        {!batchId && (
          <Field label="Batch">
            <select className="input" required value={form.batchId} onChange={set('batchId')}>
              <option value="">Select a batch…</option>
              {(batches || []).map((b) => <option key={b.id} value={b.id}>{b.batchCode} — {b.product.name}</option>)}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Defect type"><input className="input" required value={form.defectType} onChange={set('defectType')} placeholder="Contamination" /></Field>
          <Field label="Severity">
            <select className="input" value={form.severity} onChange={set('severity')}>{['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
        </div>
        <Field label="Description"><textarea rows={4} className="input" required minLength={5} value={form.description} onChange={set('description')} placeholder="What was found, where, and how it was discovered…" /></Field>
        <ModalFooter onCancel={onClose} busy={busy} submitLabel="Open case" danger />
      </form>
    </Modal>
  );
}

export function ReasonModal({ open, onClose, title, description, label = 'Reason', submitLabel, onSubmit, danger }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { await onSubmit(reason); onClose(); } catch (err) { setError(errMsg(err)); }
    setBusy(false);
  }
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      <form onSubmit={save} className="space-y-4">
        <FormError error={error} />
        <Field label={label}><textarea rows={3} className="input" required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <ModalFooter onCancel={onClose} busy={busy} submitLabel={submitLabel} danger={danger} />
      </form>
    </Modal>
  );
}
