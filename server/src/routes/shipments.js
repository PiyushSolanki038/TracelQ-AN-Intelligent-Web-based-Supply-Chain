import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, scopedLocation } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/mail.js';
import { nextCode } from '../utils/codes.js';
import { httpError } from '../middleware/error.js';

const r = Router();
r.use(requireAuth);

const canManage = requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'PRODUCTION_MANAGER', 'DISTRIBUTOR');

// Allowed status changes (workflow rule #12)
const NEXT = {
  PLANNED: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['IN_TRANSIT', 'DELIVERED', 'DELAYED'],
  IN_TRANSIT: ['DELIVERED', 'DELAYED'],
  DELAYED: ['IN_TRANSIT', 'DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const createSchema = z.object({
  sourceId: z.string().uuid(),
  destinationId: z.string().uuid(),
  carrier: z.string().optional(),
  reference: z.string().optional(),
  expectedDelivery: z.coerce.date().optional(),
  items: z.array(z.object({ batchId: z.string().uuid(), quantity: z.number().int().positive() })).min(1),
});

async function checkItems(tx, sourceId, items) {
  for (const it of items) {
    const batch = await tx.batch.findUnique({ where: { id: it.batchId } });
    if (!batch) throw httpError(400, 'Batch not found');
    if (batch.status !== 'ACTIVE') throw httpError(400, `${batch.batchCode} is ${batch.status.replace('_', ' ').toLowerCase()} and cannot be shipped`);
    const stock = await tx.batchStock.findUnique({ where: { batchId_locationId: { batchId: it.batchId, locationId: sourceId } } });
    const available = stock?.quantity || 0;
    if (it.quantity > available) throw httpError(400, `${batch.batchCode}: only ${available} units available at source, ${it.quantity} requested`);
  }
}

// Location-scoped users can only touch shipments that involve their location
function assertScope(user, s, side) {
  const loc = scopedLocation(user);
  if (!loc) return;
  if (side === 'source' && s.sourceId !== loc) throw httpError(403, 'Only the source location can dispatch this shipment');
  if (side === 'destination' && s.destinationId !== loc) throw httpError(403, 'Only the destination location can confirm receipt');
  if (side === 'any' && s.sourceId !== loc && s.destinationId !== loc) throw httpError(403, 'This shipment does not involve your location');
}

r.get('/', async (req, res) => {
  const { status, search = '' } = req.query;
  const loc = scopedLocation(req.user);
  res.json(await req.db.shipment.findMany({
    where: {
      shipmentCode: { contains: search, mode: 'insensitive' },
      ...(status && { status }),
      ...(loc && { OR: [{ sourceId: loc }, { destinationId: loc }] }),
    },
    include: { source: true, destination: true, items: { select: { quantity: true } }, _count: { select: { items: true } } },
    orderBy: { createdAt: 'desc' },
  }));
});

r.get('/:id', async (req, res, next) => {
  try {
    const s = await req.db.shipment.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        source: true, destination: true,
        items: { include: { batch: { include: { product: true } } } },
        movements: { orderBy: { timestamp: 'asc' }, include: { batch: true, fromLocation: true, toLocation: true, user: { select: { name: true } } } },
      },
    });
    assertScope(req.user, s, 'any');
    const loc = scopedLocation(req.user);
    const allowedNext = NEXT[s.status].filter((st) => {
      if (!loc) return true;
      if (st === 'DELIVERED') return s.destinationId === loc;
      return s.sourceId === loc;
    });
    res.json({ ...s, allowedNext });
  } catch (e) { next(e); }
});

r.post('/', canManage, async (req, res, next) => {
  try {
    const data = createSchema.parse(req.body);
    if (data.sourceId === data.destinationId) throw httpError(400, 'Source and destination must be different');
    const loc = scopedLocation(req.user);
    if (loc && data.sourceId !== loc) throw httpError(403, 'You can only ship from your assigned location');

    const shipment = await req.db.$transaction(async (tx) => {
      const [src, dst] = await Promise.all([
        tx.location.findUnique({ where: { id: data.sourceId } }),
        tx.location.findUnique({ where: { id: data.destinationId } }),
      ]);
      if (!src?.isActive || !dst?.isActive) throw httpError(400, 'Source and destination must be active locations');
      await checkItems(tx, data.sourceId, data.items);
      const shipmentCode = await nextCode(tx, 'SHP', req.user.companyId);
      const { items, ...rest } = data;
      const s = await tx.shipment.create({ data: { ...rest, shipmentCode, items: { create: items } } });
      await audit(tx, { userId: req.user.id, action: 'CREATE', entityType: 'Shipment', entityId: s.id, details: { shipmentCode, items } });
      return s;
    });
    res.status(201).json(shipment);
  } catch (e) { next(e); }
});

// DISPATCHED removes stock at source; DELIVERED adds the *received* quantity at destination
r.patch('/:id/status', canManage, async (req, res, next) => {
  try {
    const { status, note, received } = z.object({
      status: z.enum(['DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'DELAYED', 'CANCELLED']),
      note: z.string().optional(),
      received: z.array(z.object({ itemId: z.string().uuid(), receivedQuantity: z.number().int().min(0) })).optional(),
    }).parse(req.body);

    const updated = await req.db.$transaction(async (tx) => {
      const s = await tx.shipment.findUniqueOrThrow({ where: { id: req.params.id }, include: { items: true, source: true, destination: true } });
      if (!NEXT[s.status].includes(status)) throw httpError(400, `Cannot change ${s.status.toLowerCase()} → ${status.toLowerCase()}`);
      assertScope(req.user, s, status === 'DELIVERED' ? 'destination' : 'source');
      const extra = {};

      if (status === 'DISPATCHED') {
        await checkItems(tx, s.sourceId, s.items);
        for (const it of s.items) {
          await tx.batchStock.update({
            where: { batchId_locationId: { batchId: it.batchId, locationId: s.sourceId } },
            data: { quantity: { decrement: it.quantity } },
          });
          await tx.movementEvent.create({
            data: { batchId: it.batchId, eventType: 'DISPATCHED', fromLocationId: s.sourceId, toLocationId: s.destinationId, quantity: it.quantity, shipmentId: s.id, userId: req.user.id, note: note || null },
          });
        }
        extra.dispatchDate = new Date();
      }

      if (status === 'DELIVERED') {
        const notes = [];
        for (const it of s.items) {
          const got = received?.find((x) => x.itemId === it.id)?.receivedQuantity ?? it.quantity;
          if (got > it.quantity) throw httpError(400, 'Received quantity cannot be more than the quantity shipped');
          await tx.shipmentItem.update({ where: { id: it.id }, data: { receivedQuantity: got } });
          if (got > 0) {
            await tx.batchStock.upsert({
              where: { batchId_locationId: { batchId: it.batchId, locationId: s.destinationId } },
              update: { quantity: { increment: got } },
              create: { batchId: it.batchId, locationId: s.destinationId, quantity: got },
            });
          }
          await tx.movementEvent.create({
            data: { batchId: it.batchId, eventType: 'RECEIVED', fromLocationId: s.sourceId, toLocationId: s.destinationId, quantity: got, shipmentId: s.id, userId: req.user.id, note: note || null },
          });
          if (got < it.quantity) {
            const short = it.quantity - got;
            notes.push(`${short} units short`);
            await tx.movementEvent.create({
              data: { batchId: it.batchId, eventType: 'ADJUSTED', toLocationId: s.destinationId, quantity: short, shipmentId: s.id, userId: req.user.id, note: `Shortage / damage reported on receipt${note ? `: ${note}` : ''}` },
            });
          }
        }
        extra.deliveredAt = new Date();
        if (notes.length) extra.discrepancyNote = [notes.join(', '), note].filter(Boolean).join(' — ');
      }

      const u = await tx.shipment.update({ where: { id: s.id }, data: { status, ...extra } });
      await audit(tx, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'Shipment', entityId: s.id, details: { from: s.status, to: status, note, discrepancy: extra.discrepancyNote } });
      return u;
    });
    if (status === 'DELAYED' || updated.discrepancyNote && status === 'DELIVERED') notify(req.user.companyId, ['WAREHOUSE_MANAGER', 'DISTRIBUTOR'], {
      subject: status === 'DELAYED' ? `🚚 Shipment ${updated.shipmentCode} is delayed` : `📦 Shipment ${updated.shipmentCode} arrived short`,
      title: status === 'DELAYED' ? `Shipment ${updated.shipmentCode} is delayed` : `Shipment ${updated.shipmentCode} arrived with a problem`,
      intro: status === 'DELAYED' ? 'The shipment was marked as delayed. Inform the receiving site.' : 'Fewer units were received than were shipped.',
      rows: [['Note', updated.discrepancyNote || note || '—']], path: `/shipments/${updated.id}`, label: 'Open shipment',
    });
    res.json(updated);
  } catch (e) { next(e); }
});

export default r;
