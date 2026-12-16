import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/error.js';

const r = Router();
r.use(requireAuth);

// Full recorded journey of a batch, built only from stored records
r.get('/:code', async (req, res, next) => {
  try {
    const batch = await req.db.batch.findFirst({
      where: { batchCode: req.params.code.trim().toUpperCase() },
      include: {
        product: true,
        manufacturedAt: true,
        stock: { include: { location: true } },
        movements: {
          orderBy: { timestamp: 'asc' },
          include: { fromLocation: true, toLocation: true, user: { select: { name: true, role: true } }, shipment: { select: { id: true, shipmentCode: true } } },
        },
        inspections: { orderBy: { inspectedAt: 'asc' }, include: { inspector: { select: { name: true } } } },
        defectCases: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!batch) throw httpError(404, 'No batch found with this ID');

    // Ordered list of unique locations the batch reached
    const path = [];
    const seen = new Set();
    const push = (loc) => { if (loc && !seen.has(loc.id)) { seen.add(loc.id); path.push(loc); } };
    push(batch.manufacturedAt);
    batch.movements.filter((m) => m.eventType === 'RECEIVED').forEach((m) => push(m.toLocation));

    // Merge movements, inspections and defects into one timeline
    const timeline = [
      ...batch.movements.map((m) => ({ kind: 'movement', at: m.timestamp, ...m })),
      ...batch.inspections.map((i) => ({ kind: 'inspection', at: i.inspectedAt, ...i })),
      ...batch.defectCases.map((d) => ({ kind: 'defect', at: d.createdAt, ...d })),
    ].sort((a, b) => new Date(a.at) - new Date(b.at));

    res.json({
      batch: { ...batch, movements: undefined, inspections: undefined, defectCases: undefined },
      path,
      timeline,
      currentStock: batch.stock.filter((s) => s.quantity > 0),
    });
  } catch (e) { next(e); }
});

export default r;
