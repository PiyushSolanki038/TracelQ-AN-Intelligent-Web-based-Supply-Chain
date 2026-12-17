import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { httpError } from '../middleware/error.js';
import { audit } from '../utils/audit.js';

const r = Router();
r.use(requireAuth, requireRole('ADMIN', 'QUALITY_INSPECTOR', 'PRODUCTION_MANAGER'));

/* Mock recall (recall drill).
   Start from one batch (e.g. a bad raw material), follow the family tree to every batch
   made from it, then find where every unit is right now: in stock at a site,
   on a truck, or already delivered. Nothing is changed — it is a drill. */
async function simulate(db, startId) {
  const t0 = Date.now();
  const start = await db.batch.findUnique({ where: { id: startId }, include: { product: { select: { name: true } } } });
  if (!start) throw httpError(404, 'Batch not found');

  // 1) every batch made (directly or indirectly) from the start batch
  const levelOf = new Map([[start.id, 0]]);
  let frontier = [start.id];
  while (frontier.length && levelOf.size < 500) {
    const links = await db.batchInput.findMany({ where: { inputBatchId: { in: frontier } }, select: { batchId: true, inputBatchId: true } });
    frontier = [];
    for (const l of links) {
      if (!levelOf.has(l.batchId)) { levelOf.set(l.batchId, levelOf.get(l.inputBatchId) + 1); frontier.push(l.batchId); }
    }
  }
  const ids = [...levelOf.keys()];

  // 2) where every unit is
  const [batches, stock, items] = await Promise.all([
    db.batch.findMany({ where: { id: { in: ids } }, select: { id: true, batchCode: true, status: true, quantity: true, product: { select: { name: true } } } }),
    db.batchStock.findMany({ where: { batchId: { in: ids }, quantity: { gt: 0 } }, include: { location: { select: { id: true, name: true, type: true, address: true } } } }),
    db.shipmentItem.findMany({ where: { batchId: { in: ids } }, include: { shipment: { select: { id: true, shipmentCode: true, status: true, destination: { select: { id: true, name: true, type: true } } } } } }),
  ]);

  const inStock = stock.map((s) => ({ batchId: s.batchId, location: s.location, quantity: s.quantity }));
  const inTransit = items.filter((i) => ['DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(i.shipment.status))
    .map((i) => ({ batchId: i.batchId, shipment: i.shipment, quantity: i.quantity }));
  const delivered = items.filter((i) => i.shipment.status === 'DELIVERED')
    .map((i) => ({ batchId: i.batchId, shipment: i.shipment, quantity: i.receivedQuantity ?? i.quantity }));

  const sum = (a) => a.reduce((s, x) => s + (x.quantity || 0), 0);
  const sites = new Map();
  inStock.forEach((s) => sites.set(s.location.id, s.location));
  [...inTransit, ...delivered].forEach((s) => s.shipment.destination && sites.set(s.shipment.destination.id, s.shipment.destination));

  return {
    start: { id: start.id, batchCode: start.batchCode, product: start.product.name },
    batches: batches.map((b) => ({ ...b, level: levelOf.get(b.id) })).sort((a, b) => a.level - b.level),
    inStock, inTransit, delivered,
    totals: {
      batches: batches.length,
      unitsInStock: sum(inStock),
      unitsInTransit: sum(inTransit),
      unitsDelivered: sum(delivered),
      sites: sites.size,
    },
    tookMs: Date.now() - t0,
  };
}

r.get('/simulate/:id', async (req, res, next) => {
  try { res.json(await simulate(req.db, req.params.id)); } catch (e) { next(e); }
});

// Save the drill result in the audit log (evidence for audits / reviews)
r.post('/simulate/:id/record', async (req, res, next) => {
  try {
    const s = await simulate(req.db, req.params.id);
    await audit(req.db, { userId: req.user.id, action: 'MOCK_RECALL', entityType: 'Batch', entityId: s.start.id, details: { batch: s.start.batchCode, ...s.totals, tookMs: s.tookMs } });
    res.json({ ok: true, ...s.totals, tookMs: s.tookMs });
  } catch (e) { next(e); }
});

export default r;
