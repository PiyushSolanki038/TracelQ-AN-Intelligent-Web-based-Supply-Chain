import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

const r = Router();
r.use(requireAuth);

const schema = z.object({
  name: z.string().min(2),
  sku: z.string().min(2),
  category: z.string().min(2),
  description: z.string().optional(),
});
const canEdit = requireRole('ADMIN', 'PRODUCTION_MANAGER');

r.get('/', async (req, res) => {
  const { search = '', archived = 'false' } = req.query;
  const products = await req.db.product.findMany({
    where: {
      isArchived: archived === 'true',
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ],
    },
    include: { _count: { select: { batches: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json(products);
});

r.get('/:id', async (req, res, next) => {
  try {
    const p = await req.db.product.findUniqueOrThrow({
      where: { id: req.params.id },
      include: { batches: { orderBy: { createdAt: 'desc' }, include: { manufacturedAt: true } } },
    });
    res.json(p);
  } catch (e) { next(e); }
});

r.post('/', canEdit, async (req, res, next) => {
  try {
    const data = schema.parse(req.body);
    const p = await req.db.product.create({ data });
    await audit(req.db, { userId: req.user.id, action: 'CREATE', entityType: 'Product', entityId: p.id, details: data });
    res.status(201).json(p);
  } catch (e) { next(e); }
});

r.put('/:id', canEdit, async (req, res, next) => {
  try {
    const data = schema.partial().parse(req.body);
    const p = await req.db.product.update({ where: { id: req.params.id }, data });
    await audit(req.db, { userId: req.user.id, action: 'UPDATE', entityType: 'Product', entityId: p.id, details: data });
    res.json(p);
  } catch (e) { next(e); }
});

r.patch('/:id/archive', canEdit, async (req, res, next) => {
  try {
    const p = await req.db.product.update({ where: { id: req.params.id }, data: { isArchived: true } });
    await audit(req.db, { userId: req.user.id, action: 'ARCHIVE', entityType: 'Product', entityId: p.id });
    res.json(p);
  } catch (e) { next(e); }
});

export default r;
