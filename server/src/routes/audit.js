import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth, requireRole('ADMIN'));

r.get('/', async (req, res) => {
  const { entityType, action, page = 1 } = req.query;
  const take = 25;
  const where = { ...(entityType && { entityType }), ...(action && { action }) };
  const [rows, total] = await Promise.all([
    req.db.auditLog.findMany({
      where, take, skip: (Number(page) - 1) * take,
      orderBy: { timestamp: 'desc' },
      include: { user: { select: { name: true, email: true, role: true } } },
    }),
    req.db.auditLog.count({ where }),
  ]);
  res.json({ rows, total, pages: Math.max(1, Math.ceil(total / take)) });
});

export default r;
