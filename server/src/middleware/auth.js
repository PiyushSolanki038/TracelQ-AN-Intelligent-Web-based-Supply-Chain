import { createRemoteJWKSet, jwtVerify } from 'jose';
import { supabaseAdmin } from '../config/supabase.js';
import { prisma, scoped } from '../config/prisma.js';

// Speed: verify the Supabase JWT locally (no network call per request),
// and cache the user's DB row briefly. Falls back to Supabase API for legacy HS256 projects.
const JWKS = createRemoteJWKSet(new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`));
const tokenCache = new Map(); // token -> { sub, exp }
const userCache = new Map();  // sub -> { user, at }
const USER_TTL = 30_000;

async function subjectFromToken(token) {
  const hit = tokenCache.get(token);
  if (hit && hit.exp > Date.now()) return hit.sub;
  let sub, exp;
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: `${process.env.SUPABASE_URL}/auth/v1` });
    sub = payload.sub; exp = payload.exp * 1000;
  } catch {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) return null;
    sub = data.user.id; exp = Date.now() + 60_000;
  }
  if (tokenCache.size > 500) tokenCache.clear();
  tokenCache.set(token, { sub, exp });
  return sub;
}

export const invalidateUser = (supabaseUserId) => userCache.delete(supabaseUserId);

export async function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Not signed in' });
    const sub = await subjectFromToken(token);
    if (!sub) return res.status(401).json({ message: 'Session expired, please sign in again' });

    let entry = userCache.get(sub);
    if (!entry || Date.now() - entry.at > USER_TTL) {
      const user = await prisma.user.findUnique({ where: { supabaseUserId: sub }, include: { company: true } });
      entry = { user, at: Date.now() };
      userCache.set(sub, entry);
    }
    if (!entry.user) return res.status(403).json({ message: 'This account is not registered in TraceIQ. Request access first.', code: 'NOT_REGISTERED' });
    if (entry.user.pending) return res.status(403).json({ message: 'Your access request is waiting for administrator approval.', code: 'PENDING' });
    if (!entry.user.isActive) return res.status(403).json({ message: 'Your account has been disabled. Contact your administrator.', code: 'DISABLED' });
    req.user = entry.user;
    req.db = scoped(entry.user.companyId); // every query in the request is limited to this company
    next();
  } catch (e) { next(e); }
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: `Your role (${req.user.role.replaceAll('_', ' ').toLowerCase()}) cannot perform this action` });
  }
  next();
};

// Distributors / warehouse managers assigned to a location only see and act on that location
export const scopedLocation = (user) =>
  ['DISTRIBUTOR', 'WAREHOUSE_MANAGER'].includes(user.role) && user.locationId ? user.locationId : null;
