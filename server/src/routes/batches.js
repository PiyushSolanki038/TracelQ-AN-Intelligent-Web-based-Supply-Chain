import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole, scopedLocation } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { nextCode } from '../utils/codes.js';
import { httpError } from '../middleware/error.js';

const r = Router();
r.use(requireAuth);

const schema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  productionDate: z.coerce.date(),
  expiryDate: z.coerce.date().optional(),
  manufacturedAtId: z.string().uuid(),
  notes: z.string().optional(),
});

r.get('/', async (req, res) => {
  const { search = '', status, productId } = req.query;
  const batches = await req.db.batch.findMany({
    where: {
      batchCode: { contains: search, mode: 'insensitive' },
      ...(status && { status }),
      ...(productId && { productId }),
      ...(scopedLocation(req.user) && { OR: [
        { stock: { some: { locationId: scopedLocation(req.user), quantity: { gt: 0 } } } },
        { shipmentItems: { some: { shipment: { destinationId: scopedLocation(req.user) } } } },
      ] }),
    },
    include: { product: true, manufacturedAt: true },
    orderBy: { createdAt: 'desc' },
  });
  res.json(batches);
});

// Search by human Batch ID: /api/batches/code/TRQ-BAT-2026-001
r.get('/code/:code', async (req, res, next) => {
  try {
    const b = await req.db.batch.findFirstOrThrow({ where: { batchCode: req.params.code } });
    res.json(b);
  } catch (e) { next(e); }
});

r.get('/:id', async (req, res, next) => {
  try {
    const b = await req.db.batch.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        product: true,
        manufacturedAt: true,
        createdBy: { select: { name: true } },
        stock: { where: { quantity: { gt: 0 } }, include: { location: true } },
        movements: {
          orderBy: { timestamp: 'asc' },
          include: { fromLocation: true, toLocation: true, user: { select: { name: true } }, shipment: { select: { id: true, shipmentCode: true } } },
        },
        inspections: { orderBy: { inspectedAt: 'desc' }, include: { inspector: { select: { name: true } } } },
        shipmentItems: { include: { shipment: { include: { source: true, destination: true } } } },
        defectCases: true,
      },
    });
    const currentQuantity = b.stock.reduce((s, x) => s + x.quantity, 0);
    res.json({ ...b, currentQuantity });
  } catch (e) { next(e); }
});

// Create batch = new code + stock at factory + CREATED movement + audit, all atomic
r.post('/', requireRole('ADMIN', 'PRODUCTION_MANAGER'), async (req, res, next) => {
  try {
    const data = schema.parse(req.body);

    const batch = await req.db.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: data.productId } });
      if (!product || product.isArchived) throw httpError(400, 'Product does not exist or is archived');
      const loc = await tx.location.findUnique({ where: { id: data.manufacturedAtId } });
      if (!loc || loc.type !== 'FACTORY') throw httpError(400, 'Manufacturing location must be an active FACTORY');

      const batchCode = await nextCode(tx, 'BAT', req.user.companyId);
      const b = await tx.batch.create({ data: { ...data, batchCode, createdById: req.user.id } });

      await tx.batchStock.create({ data: { batchId: b.id, locationId: loc.id, quantity: data.quantity } });
      await tx.movementEvent.create({
        data: { batchId: b.id, eventType: 'CREATED', toLocationId: loc.id, quantity: data.quantity, userId: req.user.id, note: `Batch created at ${loc.name}` },
      });
      await audit(tx, { userId: req.user.id, action: 'CREATE', entityType: 'Batch', entityId: b.id, details: { batchCode, quantity: data.quantity } });
      return b;
    });

    res.status(201).json(batch);
  } catch (e) { next(e); }
});

// Release a hold (business rule #7: only authorized user, with a recorded resolution)
r.post('/:id/release', requireRole('ADMIN', 'QUALITY_INSPECTOR'), async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().min(5, 'Please describe the resolution') }).parse(req.body);
    const b = await req.db.$transaction(async (tx) => {
      const batch = await tx.batch.findUniqueOrThrow({ where: { id: req.params.id } });
      if (batch.status !== 'ON_HOLD') throw httpError(400, `Only ON_HOLD batches can be released (current: ${batch.status})`);
      const u = await tx.batch.update({ where: { id: batch.id }, data: { status: 'ACTIVE' } });
      const qty = await tx.batchStock.aggregate({ where: { batchId: batch.id }, _sum: { quantity: true } });
      await tx.movementEvent.create({ data: { batchId: batch.id, eventType: 'RELEASED', quantity: qty._sum.quantity || 0, userId: req.user.id, note: reason } });
      await audit(tx, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'Batch', entityId: batch.id, details: { from: 'ON_HOLD', to: 'ACTIVE', reason } });
      return u;
    });
    res.json(b);
  } catch (e) { next(e); }
});

// Report damaged / lost stock at a location (removes it from recorded stock)
r.post('/:id/adjust', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'DISTRIBUTOR', 'PRODUCTION_MANAGER'), async (req, res, next) => {
  try {
    const { locationId, quantity, reason } = z.object({
      locationId: z.string().uuid(), quantity: z.number().int().positive(), reason: z.string().min(5),
    }).parse(req.body);
    const loc = scopedLocation(req.user);
    if (loc && loc !== locationId) throw httpError(403, 'You can only report stock at your assigned location');
    await req.db.$transaction(async (tx) => {
      const stock = await tx.batchStock.findUnique({ where: { batchId_locationId: { batchId: req.params.id, locationId } } });
      if (!stock || stock.quantity < quantity) throw httpError(400, `Only ${stock?.quantity || 0} units recorded at this location`);
      await tx.batchStock.update({ where: { id: stock.id }, data: { quantity: { decrement: quantity } } });
      await tx.movementEvent.create({ data: { batchId: req.params.id, eventType: 'ADJUSTED', toLocationId: locationId, quantity, userId: req.user.id, note: `Damaged / lost stock: ${reason}` } });
      await audit(tx, { userId: req.user.id, action: 'ADJUST', entityType: 'Batch', entityId: req.params.id, details: { locationId, quantity, reason } });
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Manual hold
r.post('/:id/hold', requireRole('ADMIN', 'QUALITY_INSPECTOR', 'WAREHOUSE_MANAGER'), async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().min(5) }).parse(req.body);
    const b = await req.db.$transaction(async (tx) => {
      const batch = await tx.batch.findUniqueOrThrow({ where: { id: req.params.id } });
      if (batch.status !== 'ACTIVE') throw httpError(400, 'Only ACTIVE batches can be put on hold');
      const u = await tx.batch.update({ where: { id: batch.id }, data: { status: 'ON_HOLD' } });
      const qty = await tx.batchStock.aggregate({ where: { batchId: batch.id }, _sum: { quantity: true } });
      await tx.movementEvent.create({ data: { batchId: batch.id, eventType: 'HOLD', quantity: qty._sum.quantity || 0, userId: req.user.id, note: reason } });
      await audit(tx, { userId: req.user.id, action: 'STATUS_CHANGE', entityType: 'Batch', entityId: batch.id, details: { from: 'ACTIVE', to: 'ON_HOLD', reason } });
      return u;
    });
    res.json(b);
  } catch (e) { next(e); }
});

export default r;
