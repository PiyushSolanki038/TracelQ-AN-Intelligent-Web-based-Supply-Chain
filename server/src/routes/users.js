import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, requireRole, invalidateUser } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { sendMail, layout, appUrl } from '../utils/mail.js';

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

// Invite by email: no password needed. The person gets a link, sets a password
// (or just uses "Continue with Google" with the same email).
r.post('/invite', async (req, res, next) => {
  try {
    const body = z.object({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), role: z.enum(roles), locationId: z.string().uuid().optional() }).parse(req.body);
    const redirectTo = `${appUrl()}/reset-password`;
    let link; let supabaseUserId;
    const gen = await supabaseAdmin.auth.admin.generateLink({ type: 'invite', email: body.email, options: { redirectTo } });
    if (gen.error) return res.status(400).json({ message: gen.error.message.toLowerCase().includes('already') ? 'This email already has a TraceIQ login' : gen.error.message });
    link = gen.data.properties.action_link; supabaseUserId = gen.data.user.id;
    const user = await req.db.user.create({ data: { name: body.name, email: body.email, role: body.role, locationId: body.locationId, supabaseUserId } });
    await audit(req.db, { userId: req.user.id, action: 'INVITE', entityType: 'User', entityId: user.id, details: { role: user.role, email: user.email } });
    const sent = await sendMail({ to: body.email, subject: `${req.user.name} invited you to ${req.user.company.name} on TraceIQ`, html: layout({
      title: `Join ${req.user.company.name} on TraceIQ`,
      intro: 'Click the button to accept and choose your password. Or open TraceIQ and use "Continue with Google" with this same email.',
      rows: [['Role', body.role.replaceAll('_', ' ').toLowerCase()], ['Invited by', req.user.name]], button: { url: link, label: 'Accept invite' },
    }) });
    // If email is not set up yet, give the admin the link to share themselves
    res.status(201).json({ user, emailed: !!sent.ok, inviteLink: sent.ok ? undefined : link });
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
    sendMail({ to: user.email, subject: `You were added to ${req.user.company.name} on TraceIQ`, html: layout({
      title: `Welcome to ${req.user.company.name}`, intro: `${req.user.name} added you to TraceIQ. Sign in with this email and the password they gave you (you can change it in Settings), or use "Continue with Google".`,
      rows: [['Role', user.role.replaceAll('_', ' ').toLowerCase()], ['Email', user.email]], button: { url: `${appUrl()}/login`, label: 'Sign in' },
    }) });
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
