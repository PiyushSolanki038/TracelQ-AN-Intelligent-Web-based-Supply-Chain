import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

const r = Router();
r.use(requireAuth);

const schema = z.object({
  name: z.string().min(2),
  type: z.enum(['FACTORY', 'WAREHOUSE', 'DISTRIBUTION_CENTER']),
  address: z.string().min(3),
  contact: z.string().optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  isActive: z.boolean().optional(),
});

r.get('/', async (req, res) => {
  const { type } = req.query;
  res.json(await req.db.location.findMany({ where: type ? { type } : {}, orderBy: { name: 'asc' } }));
});

// Location + batches currently stocked there
r.get('/:id', async (req, res, next) => {
  try {
    const loc = await req.db.location.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { stock: { where: { quantity: { gt: 0 } }, include: { batch: { include: { product: true } } } } },
    });
    res.json(loc);
  } catch (e) { next(e); }
});

// Batches with stock > 0 at this location (used by the shipment form)
r.get('/:id/stock', async (req, res) => {
  const stock = await req.db.batchStock.findMany({
    where: { locationId: req.params.id, quantity: { gt: 0 }, batch: { status: 'ACTIVE' } },
    include: { batch: { include: { product: true } } },
  });
  res.json(stock);
});

r.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = schema.parse(req.body);
    const loc = await req.db.location.create({ data });
    await audit(req.db, { userId: req.user.id, action: 'CREATE', entityType: 'Location', entityId: loc.id, details: data });
    res.status(201).json(loc);
  } catch (e) { next(e); }
});

r.put('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = schema.partial().parse(req.body);
    const loc = await req.db.location.update({ where: { id: req.params.id }, data });
    await audit(req.db, { userId: req.user.id, action: 'UPDATE', entityType: 'Location', entityId: loc.id, details: data });
    res.json(loc);
  } catch (e) { next(e); }
});

export default r;
