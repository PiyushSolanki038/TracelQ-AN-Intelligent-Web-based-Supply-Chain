import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/mail.js';
import { httpError } from '../middleware/error.js';

const r = Router();
r.use(requireAuth);
const canInspect = requireRole('ADMIN', 'QUALITY_INSPECTOR');

const schema = z.object({
  batchId: z.string().uuid(),
  result: z.enum(['PASSED', 'FAILED', 'NEEDS_REVIEW']),
  checklist: z.array(z.object({ item: z.string(), ok: z.boolean() })).optional(),
  notes: z.string().optional(),
  attachment: z.object({ name: z.string(), base64: z.string(), type: z.string() }).optional(),
});

r.get('/', async (req, res) => {
  const { result, batchId } = req.query;
  res.json(await req.db.inspection.findMany({
    where: { ...(result && { result }), ...(batchId && { batchId }) },
    include: { batch: { include: { product: true } }, inspector: { select: { name: true } } },
    orderBy: { inspectedAt: 'desc' },
  }));
});

r.get('/summary', async (req, res) => {
  const g = await req.db.inspection.groupBy({ by: ['result'], _count: true });
  res.json(Object.fromEntries(g.map((x) => [x.result, x._count])));
});

// FAILED inspection automatically puts batch ON_HOLD (business rule #6)
r.post('/', canInspect, async (req, res, next) => {
  try {
    const data = schema.parse(req.body);
    const batch = await req.db.batch.findUnique({ where: { id: data.batchId } });
    if (!batch) throw httpError(404, 'Batch not found');

    let attachmentUrl;
    if (data.attachment) {
      const buf = Buffer.from(data.attachment.base64, 'base64');
      if (buf.length > 5 * 1024 * 1024) throw httpError(400, 'Attachment must be under 5 MB');
      const path = `${batch.batchCode}/${Date.now()}-${data.attachment.name.replace(/[^\w.-]/g, '_')}`;
      const { error } = await supabaseAdmin.storage.from('inspections').upload(path, buf, { contentType: data.attachment.type });
      if (error) throw httpError(400, `Upload failed: ${error.message}`);
      attachmentUrl = path;
    }

    const insp = await req.db.$transaction(async (tx) => {
      const i = await tx.inspection.create({
        data: { batchId: data.batchId, result: data.result, checklist: data.checklist, notes: data.notes, attachmentUrl, inspectorId: req.user.id },
      });
      if (data.result === 'FAILED' && batch.status === 'ACTIVE') {
        await tx.batch.update({ where: { id: batch.id }, data: { status: 'ON_HOLD' } });
        const qty = await tx.batchStock.aggregate({ where: { batchId: batch.id }, _sum: { quantity: true } });
        await tx.movementEvent.create({
          data: { batchId: batch.id, eventType: 'HOLD', quantity: qty._sum.quantity || 0, userId: req.user.id, note: 'Auto-hold: failed quality inspection' },
        });
        await audit(tx, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'Batch', entityId: batch.id, details: { from: 'ACTIVE', to: 'ON_HOLD', reason: 'Failed inspection' } });
      }
      await audit(tx, { userId: req.user.id, action: 'CREATE', entityType: 'Inspection', entityId: i.id, details: { batch: batch.batchCode, result: data.result } });
      return i;
    });
    if (data.result === 'FAILED') notify(req.user.companyId, ['QUALITY_INSPECTOR', 'PRODUCTION_MANAGER'], {
      subject: `⚠️ Inspection failed: ${batch.batchCode}`, title: `Batch ${batch.batchCode} failed inspection`,
      intro: 'The batch was put on hold automatically and cannot be shipped until it is released.',
      rows: [['Batch', batch.batchCode], ['Inspector', req.user.name], ['Notes', data.notes || '—']], path: `/batches/${batch.id}`, label: 'Open batch',
    });
    res.status(201).json(insp);
  } catch (e) { next(e); }
});

// Signed link to view an attachment (bucket stays private)
r.get('/:id/attachment', async (req, res, next) => {
  try {
    const i = await req.db.inspection.findUniqueOrThrow({ where: { id: req.params.id } });
    if (!i.attachmentUrl) throw httpError(404, 'No attachment');
    const { data, error } = await supabaseAdmin.storage.from('inspections').createSignedUrl(i.attachmentUrl, 300);
    if (error) throw httpError(400, error.message);
    res.json({ url: data.signedUrl });
  } catch (e) { next(e); }
});

export default r;
