import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole, invalidateUser } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

const r = Router();
r.use(requireAuth, requireRole('ADMIN'));

const roles = ['ADMIN', 'PRODUCTION_MANAGER', 'WAREHOUSE_MANAGER', 'DISTRIBUTOR', 'QUALITY_INSPECTOR'];
const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(roles),
  locationId: z.string().uuid().optional(),
});

// Approve or reject a self-registered access request
r.post('/:id/approve', async (req, res, next) => {
  try {
    const body = z.object({ role: z.enum(roles), locationId: z.string().uuid().nullable().optional() }).parse(req.body);
    const user = await req.db.user.update({ where: { id: req.params.id }, data: { ...body, pending: false, isActive: true } });
    invalidateUser(user.supabaseUserId);
    await audit(req.db, { userId: req.user.id, action: 'APPROVE_ACCESS', entityType: 'User', entityId: user.id, details: body });
    res.json(user);
  } catch (e) { next(e); }
});

r.post('/:id/reject', async (req, res, next) => {
  try {
    const user = await req.db.user.findUniqueOrThrow({ where: { id: req.params.id } });
    if (!user.pending) return res.status(400).json({ message: 'Only pending requests can be rejected' });
    await req.db.auditLog.updateMany({ where: { userId: user.id }, data: { userId: null } });
    await req.db.user.delete({ where: { id: user.id } });
    await supabaseAdmin.auth.admin.deleteUser(user.supabaseUserId);
    await audit(req.db, { userId: req.user.id, action: 'REJECT_ACCESS', entityType: 'User', entityId: user.id, details: { email: user.email } });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.get('/', async (req, res) => {
  res.json(await req.db.user.findMany({ include: { location: true }, orderBy: { createdAt: 'desc' } }));
});

r.post('/', async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: body.email, password: body.password, email_confirm: true,
    });
    if (error) return res.status(400).json({ message: error.message });
    const user = await req.db.user.create({
      data: { name: body.name, email: body.email, role: body.role, locationId: body.locationId, supabaseUserId: data.user.id },
    });
    await audit(req.db, { userId: req.user.id, action: 'CREATE', entityType: 'User', entityId: user.id, details: { role: user.role } });
    res.status(201).json(user);
  } catch (e) { next(e); }
});

r.patch('/:id', async (req, res, next) => {
  try {
    const body = z.object({ role: z.enum(roles).optional(), isActive: z.boolean().optional(), locationId: z.string().uuid().nullable().optional() }).parse(req.body);
    if (req.params.id === req.user.id && (body.role || body.isActive === false)) return res.status(400).json({ message: 'You cannot change your own role or disable yourself' });
    const user = await req.db.user.update({ where: { id: req.params.id }, data: body });
    invalidateUser(user.supabaseUserId);
    await audit(req.db, { userId: req.user.id, action: 'UPDATE', entityType: 'User', entityId: user.id, details: body });
    res.json(user);
  } catch (e) { next(e); }
});

export default r;
