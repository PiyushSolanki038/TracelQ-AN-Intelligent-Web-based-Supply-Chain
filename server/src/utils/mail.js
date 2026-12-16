import { prisma } from '../config/prisma.js';

/* Email system (Resend: https://resend.com — free plan is enough).
   Needs RESEND_API_KEY and MAIL_FROM (e.g. "TraceIQ <alerts@yourdomain.com>").
   Without them, emails are skipped and logged, so the app never breaks. */
const APP_URL = () => (process.env.APP_URL || (process.env.CLIENT_URL || '').split(',').map((s) => s.trim()).filter((s) => s.startsWith('https'))[0] || 'http://localhost:5173');
export const appUrl = APP_URL;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// One clean, simple email layout used by every message
export function layout({ title, intro, rows = [], button, footer }) {
  const rowHtml = rows.map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#71717a;font-size:13px">${esc(k)}</td><td style="padding:6px 0;font-size:13px;color:#18181b;font-weight:600">${esc(v)}</td></tr>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:520px;margin:24px auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e4e4e7">
    <div style="background:#ea580c;padding:18px 24px;color:#fff;font-weight:700;font-size:16px">TraceIQ</div>
    <div style="padding:24px">
      <h1 style="margin:0 0 8px;font-size:18px;color:#18181b">${esc(title)}</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#3f3f46">${esc(intro)}</p>
      ${rows.length ? `<table style="border-collapse:collapse;margin-bottom:16px">${rowHtml}</table>` : ''}
      ${button ? `<a href="${esc(button.url)}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;padding:11px 18px;border-radius:9px;font-size:14px;font-weight:600">${esc(button.label)}</a>` : ''}
    </div>
    <div style="padding:14px 24px;border-top:1px solid #f4f4f5;font-size:11px;color:#a1a1aa">${esc(footer || 'You get this email because you use TraceIQ.')}</div>
  </div></body></html>`;
}

export async function sendMail({ to, subject, html }) {
  const list = [].concat(to).filter(Boolean);
  if (!list.length) return { skipped: 'no recipients' };
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) {
    console.log(`[mail skipped — set RESEND_API_KEY and MAIL_FROM] ${subject} → ${list.join(', ')}`);
    return { skipped: 'not configured' };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: list, subject, html }),
    });
    if (!res.ok) console.error('[mail failed]', res.status, await res.text());
    return { ok: res.ok };
  } catch (e) {
    console.error('[mail error]', e.message);
    return { ok: false };
  }
}

// Emails of active users in a company with the given roles (always includes admins)
export async function recipients(companyId, roles = []) {
  const users = await prisma.user.findMany({
    where: { companyId, isActive: true, pending: false, role: { in: ['ADMIN', ...roles] } },
    select: { email: true },
  });
  return [...new Set(users.map((u) => u.email))];
}

// Fire-and-forget: never make a request wait for (or fail because of) an email
export function notify(companyId, roles, { subject, title, intro, rows, path, label }) {
  recipients(companyId, roles)
    .then((to) => sendMail({ to, subject, html: layout({ title, intro, rows, button: path ? { url: `${APP_URL()}${path}`, label: label || 'Open in TraceIQ' } : null }) }))
    .catch((e) => console.error('[notify]', e.message));
}
