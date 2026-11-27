import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth);

// Alerts derived live from records (read/unread is kept in the browser)
r.get('/', async (req, res) => {
  const now = new Date();
  const week = new Date(Date.now() - 7 * 86400000);
  const [held, defects, late, failed, expiring] = await Promise.all([
    req.db.batch.findMany({ where: { status: 'ON_HOLD' }, include: { product: true }, take: 10, orderBy: { updatedAt: 'desc' } }),
    req.db.defectCase.findMany({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } }, include: { batch: true }, take: 10, orderBy: { createdAt: 'desc' } }),
    req.db.shipment.findMany({
      where: { OR: [{ status: 'DELAYED' }, { status: { in: ['DISPATCHED', 'IN_TRANSIT'] }, expectedDelivery: { lt: now } }] },
      include: { destination: true }, take: 10,
    }),
    req.db.inspection.findMany({ where: { result: 'FAILED', inspectedAt: { gte: week } }, include: { batch: true }, take: 10, orderBy: { inspectedAt: 'desc' } }),
    req.db.batch.findMany({ where: { status: 'ACTIVE', expiryDate: { gte: now, lte: new Date(Date.now() + 14 * 86400000) } }, take: 10 }),
  ]);
  const items = [
    ...defects.map((d) => ({ id: `def-${d.id}-${d.status}`, tone: 'red', title: `Defect case ${d.caseCode} is ${d.status.toLowerCase()}`, text: `${d.batch.batchCode} · ${d.defectType} · ${d.severity.toLowerCase()} severity`, to: `/defects/${d.id}`, at: d.updatedAt })),
    ...failed.map((i) => ({ id: `insp-${i.id}`, tone: 'red', title: `Inspection failed for ${i.batch.batchCode}`, text: i.notes || 'Batch was placed on hold automatically', to: `/batches/${i.batchId}`, at: i.inspectedAt })),
    ...late.map((s) => ({ id: `late-${s.id}-${s.status}`, tone: 'orange', title: `Shipment ${s.shipmentCode} is delayed`, text: `Expected at ${s.destination.name} ${s.expectedDelivery ? `on ${s.expectedDelivery.toISOString().slice(0, 10)}` : ''}`, to: `/shipments/${s.id}`, at: s.expectedDelivery || s.updatedAt })),
    ...held.map((b) => ({ id: `hold-${b.id}-${b.updatedAt.getTime()}`, tone: 'amber', title: `${b.batchCode} is on hold`, text: `${b.product.name} cannot be dispatched until released`, to: `/batches/${b.id}`, at: b.updatedAt })),
    ...expiring.map((b) => ({ id: `exp-${b.id}`, tone: 'amber', title: `${b.batchCode} expires soon`, text: `Expiry ${b.expiryDate.toISOString().slice(0, 10)}`, to: `/batches/${b.id}`, at: b.expiryDate })),
  ];
  if (req.user.role === 'ADMIN') {
    const pending = await req.db.user.findMany({ where: { pending: true }, orderBy: { createdAt: 'desc' }, take: 10 });
    pending.forEach((u) => items.push({ id: `req-${u.id}`, tone: 'amber', title: `${u.name} requested access`, text: `${u.email} · ${u.role.replaceAll('_', ' ').toLowerCase()}`, to: '/users', at: u.createdAt }));
  }
  items.sort((a, b) => new Date(b.at) - new Date(a.at));
  res.json(items);
});

export default r;
