import { Router } from 'express';
import { z } from 'zod';
import { prisma, scoped } from '../config/prisma.js';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAuth, invalidateUser } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';
import { sendMail, layout, appUrl } from '../utils/mail.js';

const r = Router();
r.get('/me', requireAuth, (req, res) => res.json(req.user));

// Simple in-memory rate limit for public sign-up (per IP)
const hits = new Map();
const limited = (ip) => {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 15 * 60_000);
  list.push(now); hits.set(ip, list);
  return list.length > 5;
};

// Public: a company signs up. Creates the company workspace and its first Administrator.
// The administrator then adds employees from Users & Roles.
r.post('/register-company', async (req, res, next) => {
  try {
    if (limited(req.ip)) return res.status(429).json({ message: 'Too many attempts. Please try again in a few minutes.' });
    const body = z.object({
      companyName: z.string().trim().min(2, 'Enter your company name'),
      industry: z.string().trim().max(60).optional(),
      name: z.string().trim().min(2, 'Enter your full name'),
      email: z.string().trim().toLowerCase().email('Enter a valid email'),
      password: z.string().min(8, 'Password must be at least 8 characters'),
    }).parse(req.body);

    if (await prisma.user.findUnique({ where: { email: body.email } })) {
      return res.status(409).json({ message: 'An account with this email already exists. Try signing in.' });
    }
    const { data, error } = await supabaseAdmin.auth.admin.createUser({ email: body.email, password: body.password, email_confirm: true });
    if (error) return res.status(400).json({ message: error.message.toLowerCase().includes('already') ? 'An account with this email already exists. Try signing in.' : error.message });

    try {
      const company = await prisma.company.create({
        data: {
          name: body.companyName, industry: body.industry || null,
          users: { create: { name: body.name, email: body.email, role: 'ADMIN', supabaseUserId: data.user.id } },
        },
        include: { users: true },
      });
      await audit(scoped(company.id), { userId: company.users[0].id, action: 'CREATE', entityType: 'Company', entityId: company.id, details: { name: company.name } });
      welcome(body.email, body.name, company.name);
      res.status(201).json({ ok: true, companyId: company.id });
    } catch (e) {
      await supabaseAdmin.auth.admin.deleteUser(data.user.id); // roll back the login if the workspace failed
      throw e;
    }
  } catch (e) { next(e); }
});

function welcome(email, name, companyName) {
  sendMail({
    to: email, subject: `Welcome to TraceIQ, ${name.split(' ')[0]}`,
    html: layout({
      title: `${companyName} is ready on TraceIQ`,
      intro: 'Your workspace is set up and you are its Administrator. Next steps: add your factories and warehouses, add products, then invite your team.',
      rows: [['Company', companyName], ['Your role', 'Administrator']],
      button: { url: `${appUrl()}/`, label: 'Open TraceIQ' },
    }),
  });
}

/* Google sign-in (or any login without a TraceIQ profile yet).
   The person is signed in with Supabase but has no company. They either:
   - were invited  → we attach them to that company (matched by email), or
   - are new       → they create their company here and become its Administrator. */
async function supabaseUserFromHeader(req) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error ? null : data.user;
}

r.get('/onboarding', async (req, res, next) => {
  try {
    const su = await supabaseUserFromHeader(req);
    if (!su) return res.status(401).json({ message: 'Please sign in again' });
    const existing = await prisma.user.findFirst({ where: { OR: [{ supabaseUserId: su.id }, { email: su.email.toLowerCase() }] }, include: { company: true } });
    res.json({
      email: su.email,
      name: su.user_metadata?.full_name || su.user_metadata?.name || '',
      registered: !!existing && existing.supabaseUserId === su.id,
      invitedTo: existing && existing.supabaseUserId !== su.id ? existing.company.name : null,
    });
  } catch (e) { next(e); }
});

r.post('/onboarding', async (req, res, next) => {
  try {
    if (limited(req.ip)) return res.status(429).json({ message: 'Too many attempts. Please try again in a few minutes.' });
    const su = await supabaseUserFromHeader(req);
    if (!su) return res.status(401).json({ message: 'Please sign in again' });
    const email = su.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      if (existing.supabaseUserId === su.id) return res.json({ ok: true });
      // Invited earlier with the same email: link this Google login to that profile
      await prisma.user.update({ where: { id: existing.id }, data: { supabaseUserId: su.id } });
      invalidateUser(su.id);
      return res.json({ ok: true, joined: true });
    }

    const body = z.object({
      companyName: z.string().trim().min(2, 'Enter your company name'),
      industry: z.string().trim().max(60).optional(),
      name: z.string().trim().min(2, 'Enter your full name'),
    }).parse(req.body);
    const company = await prisma.company.create({
      data: { name: body.companyName, industry: body.industry || null, users: { create: { name: body.name, email, role: 'ADMIN', supabaseUserId: su.id } } },
      include: { users: true },
    });
    await audit(scoped(company.id), { userId: company.users[0].id, action: 'CREATE', entityType: 'Company', entityId: company.id, details: { name: company.name, via: 'google' } });
    invalidateUser(su.id); // forget the cached 'not registered' answer
    welcome(email, body.name, company.name);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
