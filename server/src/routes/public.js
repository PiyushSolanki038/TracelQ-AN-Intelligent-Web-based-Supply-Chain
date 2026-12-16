import { Router } from 'express';
import { prisma } from '../config/prisma.js';

const r = Router();

// Simple per-IP limit so the public page can't be scraped fast
const hits = new Map();
r.use((req, res, next) => {
  const now = Date.now();
  const list = (hits.get(req.ip) || []).filter((t) => now - t < 60_000);
  list.push(now); hits.set(req.ip, list);
  if (hits.size > 5000) hits.clear();
  if (list.length > 60) return res.status(429).json({ message: 'Too many requests, please wait a minute.' });
  next();
});

/* Public product passport: what a customer sees after scanning the QR code on a pack.
   Looked up by the batch's random ID (not guessable), and it only shows safe facts:
   no people, no quantities in stock, no internal notes. */
r.get('/batch/:id', async (req, res, next) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).json({ message: 'Product not found' });
    const b = await prisma.batch.findUnique({
      where: { id: req.params.id },
      include: {
        company: { select: { name: true } },
        product: { select: { name: true, category: true } },
        manufacturedAt: { select: { name: true, address: true } },
        movements: { where: { eventType: 'RECEIVED' }, orderBy: { timestamp: 'asc' }, include: { toLocation: { select: { name: true, type: true } } } },
        inspections: { select: { result: true, inspectedAt: true } },
        defectCases: { select: { severity: true, status: true } },
      },
    });
    if (!b) return res.status(404).json({ message: 'Product not found' });

    const journey = [{ step: 'Made', place: b.manufacturedAt.name, at: b.productionDate }];
    const seen = new Set([b.manufacturedAt.name]);
    for (const m of b.movements) {
      if (m.toLocation && !seen.has(m.toLocation.name)) {
        seen.add(m.toLocation.name);
        journey.push({ step: m.toLocation.type === 'WAREHOUSE' ? 'Stored' : 'Delivered', place: m.toLocation.name, at: m.timestamp });
      }
    }
    const passed = b.inspections.filter((i) => i.result === 'PASSED').length;
    const safety = b.status === 'RECALLED' ? 'RECALLED' : b.status === 'DEFECTIVE' || b.status === 'ON_HOLD' ? 'UNDER_REVIEW' : 'OK';

    res.json({
      company: b.company.name,
      product: b.product.name,
      category: b.product.category,
      batchCode: b.batchCode,
      madeAt: b.manufacturedAt.name,
      productionDate: b.productionDate,
      expiryDate: b.expiryDate,
      expired: b.expiryDate ? new Date(b.expiryDate) < new Date() : false,
      safety,
      checks: { total: b.inspections.length, passed },
      journey,
    });
  } catch (e) { next(e); }
});

export default r;
