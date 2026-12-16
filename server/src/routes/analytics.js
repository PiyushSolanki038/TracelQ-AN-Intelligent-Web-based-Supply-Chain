import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { sendMail, layout, appUrl } from '../utils/mail.js';

const r = Router();
r.use(requireAuth);

const DAY = 86400000;
const weekKey = (d) => {
  const x = new Date(d); x.setUTCHours(0, 0, 0, 0);
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); // Monday
  return x.toISOString().slice(0, 10);
};

async function build(db) {
  const since = new Date(Date.now() - 12 * 7 * DAY);
  const [batches, shipments, inspections, defects] = await Promise.all([
    db.batch.findMany({ select: { id: true, createdAt: true, status: true, quantity: true, manufacturedAt: { select: { id: true, name: true } }, product: { select: { id: true, name: true } } } }),
    db.shipment.findMany({ select: { status: true, dispatchDate: true, deliveredAt: true, expectedDelivery: true, discrepancyNote: true, createdAt: true } }),
    db.inspection.findMany({ select: { result: true, batchId: true } }),
    db.defectCase.findMany({ select: { severity: true, createdAt: true, batchId: true } }),
  ]);

  // Batches made per week (last 12 weeks)
  const weeks = {};
  for (let i = 11; i >= 0; i--) weeks[weekKey(Date.now() - i * 7 * DAY)] = { week: '', batches: 0, defects: 0 };
  for (const b of batches) { const k = weekKey(b.createdAt); if (weeks[k] && b.createdAt >= since) weeks[k].batches++; }
  for (const d of defects) { const k = weekKey(d.createdAt); if (weeks[k]) weeks[k].defects++; }
  const perWeek = Object.entries(weeks).map(([k, v]) => ({ ...v, week: k.slice(5) }));

  // Delivery performance
  const delivered = shipments.filter((s) => s.status === 'DELIVERED' && s.dispatchDate && s.deliveredAt);
  const avgDeliveryDays = delivered.length ? +(delivered.reduce((a, s) => a + (s.deliveredAt - s.dispatchDate) / DAY, 0) / delivered.length).toFixed(1) : null;
  const onTime = delivered.filter((s) => !s.expectedDelivery || s.deliveredAt <= new Date(s.expectedDelivery.getTime() + DAY)).length;
  const onTimeRate = delivered.length ? Math.round((onTime / delivered.length) * 100) : null;

  // Quality
  const failed = inspections.filter((i) => i.result === 'FAILED').length;
  const passRate = inspections.length ? Math.round(((inspections.length - failed) / inspections.length) * 100) : null;
  const recalled = batches.filter((b) => b.status === 'RECALLED').length;
  const recallRate = batches.length ? +((recalled / batches.length) * 100).toFixed(1) : 0;

  // Risk by factory and by product: how often their batches fail checks or get a defect case
  const batchById = new Map(batches.map((b) => [b.id, b]));
  const group = (keyOf) => {
    const m = new Map();
    const get = (b) => { const k = keyOf(b); if (!m.has(k.id)) m.set(k.id, { name: k.name, batches: 0, failedChecks: 0, checks: 0, defects: 0 }); return m.get(k.id); };
    batches.forEach((b) => get(b).batches++);
    inspections.forEach((i) => { const b = batchById.get(i.batchId); if (b) { const g = get(b); g.checks++; if (i.result === 'FAILED') g.failedChecks++; } });
    defects.forEach((d) => { const b = batchById.get(d.batchId); if (b) get(b).defects++; });
    return [...m.values()].map((g) => ({
      ...g,
      problemRate: g.batches ? Math.round(((g.failedChecks + g.defects) / g.batches) * 100) : 0,
    })).sort((a, b) => b.problemRate - a.problemRate);
  };
  const factories = group((b) => b.manufacturedAt);
  const products = group((b) => b.product);

  // Plain-language insights
  const insights = [];
  const avgRate = factories.length ? factories.reduce((a, f) => a + f.problemRate, 0) / factories.length : 0;
  const worst = factories[0];
  if (worst && worst.batches >= 2 && worst.problemRate > 0 && worst.problemRate >= avgRate * 1.5) {
    insights.push({ tone: 'red', text: `${worst.name} has ${worst.problemRate}% problem rate — ${avgRate ? (worst.problemRate / avgRate).toFixed(1) : '—'}x the average. Check this site first.` });
  }
  const badProduct = products[0];
  if (badProduct && badProduct.problemRate > 0 && badProduct.batches >= 2) insights.push({ tone: 'amber', text: `${badProduct.name} is the product with the most quality problems (${badProduct.problemRate}% of batches).` });
  if (onTimeRate !== null && onTimeRate < 80) insights.push({ tone: 'amber', text: `Only ${onTimeRate}% of deliveries arrive on time. Review carriers or expected dates.` });
  const shorts = shipments.filter((s) => s.discrepancyNote).length;
  if (shorts) insights.push({ tone: 'amber', text: `${shorts} shipment${shorts > 1 ? 's' : ''} arrived with fewer units than sent.` });
  if (!insights.length) insights.push({ tone: 'green', text: 'No unusual problems found. Quality and delivery look stable.' });

  return {
    totals: { batches: batches.length, shipments: shipments.length, inspections: inspections.length, defects: defects.length },
    kpis: { avgDeliveryDays, onTimeRate, passRate, recallRate },
    perWeek, factories, products: products.slice(0, 8), insights,
  };
}

r.get('/', async (req, res, next) => {
  try { res.json(await build(req.db)); } catch (e) { next(e); }
});

// Admin: email a summary of all of this to themselves (and other admins)
r.post('/email-summary', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const a = await build(req.db);
    const admins = await req.db.user.findMany({ where: { role: 'ADMIN', isActive: true, pending: false }, select: { email: true } });
    const pct = (v) => (v === null ? '—' : `${v}%`);
    const sent = await sendMail({
      to: admins.map((u) => u.email), subject: `TraceIQ summary for ${req.user.company.name}`,
      html: layout({
        title: 'Your supply chain summary',
        intro: a.insights.map((i) => i.text).join(' '),
        rows: [['Batches', String(a.totals.batches)], ['Shipments', String(a.totals.shipments)], ['QC pass rate', pct(a.kpis.passRate)], ['On-time delivery', pct(a.kpis.onTimeRate)], ['Avg delivery time', a.kpis.avgDeliveryDays === null ? '—' : `${a.kpis.avgDeliveryDays} days`], ['Recall rate', `${a.kpis.recallRate}%`]],
        button: { url: `${appUrl()}/analytics`, label: 'Open analytics' },
      }),
    });
    if (sent.skipped === 'not configured') return res.status(400).json({ message: 'Email is not set up yet (RESEND_API_KEY / MAIL_FROM missing on the server).' });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default r;
