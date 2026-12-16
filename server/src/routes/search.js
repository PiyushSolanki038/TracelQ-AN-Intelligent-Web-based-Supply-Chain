import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth);

// Global search for the Ctrl+K command palette
r.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const has = { contains: q, mode: 'insensitive' };
  const [batches, shipments, products, locations, defects] = await Promise.all([
    req.db.batch.findMany({ where: { batchCode: has }, take: 5, include: { product: true } }),
    req.db.shipment.findMany({ where: { shipmentCode: has }, take: 5, include: { source: true, destination: true } }),
    req.db.product.findMany({ where: { OR: [{ name: has }, { sku: has }] }, take: 5 }),
    req.db.location.findMany({ where: { name: has }, take: 5 }),
    req.db.defectCase.findMany({ where: { OR: [{ caseCode: has }, { defectType: has }] }, take: 5 }),
  ]);
  res.json([
    ...batches.map((b) => ({ type: 'Batch', id: b.id, title: b.batchCode, sub: b.product.name, status: b.status, to: `/batches/${b.id}` })),
    ...shipments.map((s) => ({ type: 'Shipment', id: s.id, title: s.shipmentCode, sub: `${s.source.name} → ${s.destination.name}`, status: s.status, to: `/shipments/${s.id}` })),
    ...products.map((p) => ({ type: 'Product', id: p.id, title: p.name, sub: p.sku, to: `/products/${p.id}` })),
    ...locations.map((l) => ({ type: 'Location', id: l.id, title: l.name, sub: l.type, to: `/locations/${l.id}` })),
    ...defects.map((d) => ({ type: 'Defect', id: d.id, title: d.caseCode, sub: d.defectType, status: d.status, to: `/defects/${d.id}` })),
  ]);
});

export default r;
