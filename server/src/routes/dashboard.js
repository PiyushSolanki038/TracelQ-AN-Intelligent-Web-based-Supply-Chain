import { Router } from 'express';
import { requireAuth, scopedLocation } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - 13 * 86400000); since.setHours(0, 0, 0, 0);
    const [products, locations, batchG, shipG, inspG, openDefects, delayed, recent, moves, alerts] = await Promise.all([
      req.db.product.count({ where: { isArchived: false } }),
      req.db.location.count({ where: { isActive: true } }),
      req.db.batch.groupBy({ by: ['status'], _count: true }),
      req.db.shipment.groupBy({ by: ['status'], _count: true }),
      req.db.inspection.groupBy({ by: ['result'], _count: true }),
      req.db.defectCase.count({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } } }),
      req.db.shipment.findMany({
        where: { OR: [{ status: 'DELAYED' }, { status: { in: ['DISPATCHED', 'IN_TRANSIT'] }, expectedDelivery: { lt: now } }] },
        include: { source: true, destination: true }, take: 5, orderBy: { expectedDelivery: 'asc' },
      }),
      req.db.movementEvent.findMany({
        take: 8, orderBy: { timestamp: 'desc' },
        include: { batch: { select: { id: true, batchCode: true } }, fromLocation: true, toLocation: true, user: { select: { name: true } } },
      }),
      req.db.movementEvent.findMany({ where: { timestamp: { gte: since }, eventType: { in: ['DISPATCHED', 'RECEIVED'] } }, select: { timestamp: true, eventType: true, quantity: true } }),
      req.db.batch.findMany({ where: { status: { in: ['ON_HOLD', 'DEFECTIVE', 'RECALLED'] } }, include: { product: true }, take: 5, orderBy: { updatedAt: 'desc' } }),
    ]);
    // Network graph for the dashboard map: sites + shipment lanes between them
    const [sites, lanes, stock] = await Promise.all([
      req.db.location.findMany({ where: { isActive: true }, select: { id: true, name: true, type: true } }),
      req.db.shipment.groupBy({ by: ['sourceId', 'destinationId', 'status'], _count: true, where: { status: { not: 'CANCELLED' } } }),
      req.db.batchStock.groupBy({ by: ['locationId'], _sum: { quantity: true } }),
    ]);
    const stockAt = Object.fromEntries(stock.map((x) => [x.locationId, x._sum.quantity || 0]));
    const laneMap = {};
    for (const l of lanes) {
      const key = `${l.sourceId}>${l.destinationId}`;
      laneMap[key] ||= { from: l.sourceId, to: l.destinationId, total: 0, live: 0, delayed: 0 };
      laneMap[key].total += l._count;
      if (['DISPATCHED', 'IN_TRANSIT'].includes(l.status)) laneMap[key].live += l._count;
      if (l.status === 'DELAYED') laneMap[key].delayed += l._count;
    }
    const network = { nodes: sites.map((s) => ({ ...s, stock: stockAt[s.id] || 0 })), edges: Object.values(laneMap) };

    const g = (arr, key) => Object.fromEntries(arr.map((x) => [x[key], x._count]));
    const b = g(batchG, 'status'), s = g(shipG, 'status'), i = g(inspG, 'result');

    const days = [];
    for (let k = 0; k < 14; k++) {
      const day = new Date(since.getTime() + k * 86400000);
      days.push({ date: day.toISOString().slice(5, 10), dispatched: 0, received: 0 });
    }
    for (const m of moves) {
      const idx = Math.floor((new Date(m.timestamp) - since) / 86400000);
      if (days[idx]) days[idx][m.eventType === 'DISPATCHED' ? 'dispatched' : 'received'] += m.quantity;
    }

    res.json({
      kpis: {
        products, locations,
        activeBatches: b.ACTIVE || 0,
        flaggedBatches: (b.ON_HOLD || 0) + (b.DEFECTIVE || 0) + (b.RECALLED || 0),
        inTransit: (s.DISPATCHED || 0) + (s.IN_TRANSIT || 0),
        delayed: delayed.length,
        openDefects,
      },
      batchStatus: ['ACTIVE', 'ON_HOLD', 'DEFECTIVE', 'RECALLED'].map((k) => ({ name: k, value: b[k] || 0 })),
      shipmentStatus: ['PLANNED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'DELAYED', 'CANCELLED'].map((k) => ({ name: k, value: s[k] || 0 })),
      inspections: ['PASSED', 'FAILED', 'NEEDS_REVIEW'].map((k) => ({ name: k, value: i[k] || 0 })),
      flow: days,
      delayed, recent, alerts, network,
    });
  } catch (e) { next(e); }
});

// Role-specific "your work today" lists
r.get('/my', async (req, res, next) => {
  try {
    const u = req.user;
    const loc = scopedLocation(u) || u.locationId || null;
    const location = loc ? await req.db.location.findUnique({ where: { id: loc } }) : null;
    const shipInc = { source: true, destination: true, items: { select: { quantity: true } } };
    const out = { role: u.role, location };

    const uninspected = () => req.db.batch.findMany({
      where: { status: 'ACTIVE', inspections: { none: {} } }, include: { product: true, manufacturedAt: true }, orderBy: { createdAt: 'desc' }, take: 6,
    });

    if (u.role === 'PRODUCTION_MANAGER') {
      [out.myBatches, out.awaitingInspection, out.toDispatch] = await Promise.all([
        req.db.batch.findMany({ where: { createdById: u.id }, include: { product: true }, orderBy: { createdAt: 'desc' }, take: 6 }),
        uninspected(),
        req.db.shipment.findMany({ where: { status: 'PLANNED', source: { type: 'FACTORY' } }, include: shipInc, take: 6 }),
      ]);
    } else if (u.role === 'WAREHOUSE_MANAGER' || u.role === 'DISTRIBUTOR') {
      const at = loc ? { destinationId: loc } : {};
      const from = loc ? { sourceId: loc } : {};
      [out.incoming, out.toDispatch, out.stock] = await Promise.all([
        req.db.shipment.findMany({ where: { ...at, status: { in: ['DISPATCHED', 'IN_TRANSIT', 'DELAYED'] } }, include: shipInc, orderBy: { expectedDelivery: 'asc' }, take: 6 }),
        req.db.shipment.findMany({ where: { ...from, status: 'PLANNED' }, include: shipInc, take: 6 }),
        req.db.batchStock.findMany({ where: { ...(loc && { locationId: loc }), quantity: { gt: 0 } }, include: { batch: { include: { product: true } }, location: true }, orderBy: { quantity: 'desc' }, take: 6 }),
      ]);
    } else if (u.role === 'QUALITY_INSPECTOR') {
      [out.awaitingInspection, out.onHold, out.openDefects] = await Promise.all([
        uninspected(),
        req.db.batch.findMany({ where: { status: 'ON_HOLD' }, include: { product: true }, take: 6 }),
        req.db.defectCase.findMany({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } }, include: { batch: true, _count: { select: { actions: true } } }, take: 6 }),
      ]);
    } else {
      let counts;
      [out.usersByRole, out.recentAudit, ...counts] = await Promise.all([
        req.db.user.groupBy({ by: ['role'], _count: true, where: { isActive: true } }),
        req.db.auditLog.findMany({ take: 6, orderBy: { timestamp: 'desc' }, include: { user: { select: { name: true } } } }),
        req.db.location.count(), req.db.product.count(), req.db.user.count(), req.db.batch.count(), req.db.shipment.count(),
      ]);
      const [locations, products, users, batches, shipments] = counts;
      out.setup = { locations, products, employees: users - 1, batches, shipments };
    }
    res.json(out);
  } catch (e) { next(e); }
});

export default r;
