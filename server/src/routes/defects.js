import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/mail.js';
import { nextCode } from '../utils/codes.js';
import { httpError } from '../middleware/error.js';

const r = Router();
r.use(requireAuth);
const canManage = requireRole('ADMIN', 'QUALITY_INSPECTOR');

const CASE_NEXT = { OPEN: ['INVESTIGATING', 'RESOLVED'], INVESTIGATING: ['RESOLVED'], RESOLVED: ['CLOSED', 'INVESTIGATING'], CLOSED: [] };

r.get('/', async (req, res) => {
  const { status, severity } = req.query;
  res.json(await req.db.defectCase.findMany({
    where: { ...(status && { status }), ...(severity && { severity }) },
    include: { batch: { include: { product: true } }, _count: { select: { actions: true } } },
    orderBy: { createdAt: 'desc' },
  }));
});

// Defect impact analysis: every recorded destination of the batch
async function impact(db, batchId) {
  const [stock, shipments] = await Promise.all([
    db.batchStock.findMany({ where: { batchId }, include: { location: true } }),
    db.shipmentItem.findMany({
      where: { batchId, shipment: { status: { not: 'CANCELLED' } } },
      include: { shipment: { include: { source: true, destination: true } } },
    }),
  ]);
  const map = new Map();
  for (const s of stock) {
    map.set(s.locationId, { location: s.location, currentQty: s.quantity, receivedQty: 0, inTransitQty: 0 });
  }
  for (const it of shipments) {
    const d = it.shipment.destination;
    const row = map.get(d.id) || { location: d, currentQty: 0, receivedQty: 0, inTransitQty: 0 };
    if (it.shipment.status === 'DELIVERED') row.receivedQty += it.quantity;
    else if (it.shipment.status !== 'PLANNED') row.inTransitQty += it.quantity;
    map.set(d.id, row);
  }
  return {
    destinations: [...map.values()].filter((d) => d.currentQty || d.receivedQty || d.inTransitQty),
    shipments: shipments.map((s) => ({ ...s.shipment, quantity: s.quantity })),
  };
}

r.get('/:id', async (req, res, next) => {
  try {
    const d = await req.db.defectCase.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { batch: { include: { product: true, manufacturedAt: true } }, actions: { include: { location: true }, orderBy: { createdAt: 'asc' } } },
    });
    res.json({ ...d, impact: await impact(req.db, d.batchId), allowedNext: CASE_NEXT[d.status] });
  } catch (e) { next(e); }
});

// Opening a case marks the batch DEFECTIVE and blocks shipping
r.post('/', canManage, async (req, res, next) => {
  try {
    const data = z.object({
      batchId: z.string().uuid(),
      defectType: z.string().min(2),
      severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
      description: z.string().min(5),
    }).parse(req.body);

    const c = await req.db.$transaction(async (tx) => {
      const batch = await tx.batch.findUnique({ where: { id: data.batchId } });
      if (!batch) throw httpError(404, 'Batch not found');
      const caseCode = await nextCode(tx, 'DEF', req.user.companyId);
      const dc = await tx.defectCase.create({ data: { ...data, caseCode } });
      if (batch.status !== 'RECALLED') await tx.batch.update({ where: { id: batch.id }, data: { status: 'DEFECTIVE' } });
      await audit(tx, { userId: req.user.id, action: 'CREATE', entityType: 'DefectCase', entityId: dc.id, details: { caseCode, batch: batch.batchCode, severity: data.severity } });
      return dc;
    });
    notify(req.user.companyId, ['QUALITY_INSPECTOR', 'PRODUCTION_MANAGER'], {
      subject: `🚨 New defect case ${c.caseCode} (${c.severity.toLowerCase()})`, title: `Defect case ${c.caseCode} opened`,
      intro: 'A batch was marked defective. Check where it went and start hold or recall actions.',
      rows: [['Type', c.defectType], ['Severity', c.severity], ['Details', c.description]], path: `/defects/${c.id}`, label: 'Open defect case',
    });
    res.status(201).json(c);
  } catch (e) { next(e); }
});

r.patch('/:id/status', canManage, async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['INVESTIGATING', 'RESOLVED', 'CLOSED']) }).parse(req.body);
    const d = await req.db.defectCase.findUniqueOrThrow({ where: { id: req.params.id } });
    if (!CASE_NEXT[d.status].includes(status)) throw httpError(400, `Cannot change ${d.status} → ${status}`);
    const u = await req.db.defectCase.update({ where: { id: d.id }, data: { status } });
    await audit(req.db, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'DefectCase', entityId: d.id, details: { from: d.status, to: status } });
    res.json(u);
  } catch (e) { next(e); }
});

// Hold / recall action at a location
r.post('/:id/actions', canManage, async (req, res, next) => {
  try {
    const data = z.object({
      locationId: z.string().uuid(),
      actionType: z.enum(['HOLD', 'RECALL']),
      quantity: z.number().int().positive(),
      note: z.string().optional(),
    }).parse(req.body);

    const a = await req.db.$transaction(async (tx) => {
      const d = await tx.defectCase.findUniqueOrThrow({ where: { id: req.params.id } });
      const action = await tx.recallAction.create({ data: { ...data, defectCaseId: d.id } });
      if (data.actionType === 'RECALL') await tx.batch.update({ where: { id: d.batchId }, data: { status: 'RECALLED' } });
      await audit(tx, { userId: req.user.id, action: 'CREATE', entityType: 'RecallAction', entityId: action.id, details: data });
      return action;
    });
    if (a.actionType === 'RECALL') notify(req.user.companyId, ['WAREHOUSE_MANAGER', 'DISTRIBUTOR', 'QUALITY_INSPECTOR'], {
      subject: '🚨 Recall started', title: 'A recall action was started',
      intro: 'Stop selling or shipping the affected units and follow the recall steps.',
      rows: [['Quantity', String(a.quantity)], ['Note', a.note || '—']], path: `/defects/${req.params.id}`, label: 'Open recall',
    });
    res.status(201).json(a);
  } catch (e) { next(e); }
});

r.patch('/actions/:actionId', canManage, async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']) }).parse(req.body);
    const a = await req.db.recallAction.update({ where: { id: req.params.actionId }, data: { status } });
    await audit(req.db, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'RecallAction', entityId: a.id, details: { status } });
    res.json(a);
  } catch (e) { next(e); }
});

export default r;
