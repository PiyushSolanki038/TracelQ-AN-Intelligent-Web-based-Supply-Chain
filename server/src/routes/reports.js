import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

const r = Router();
r.use(requireAuth);

const d = (x) => (x ? new Date(x).toISOString().slice(0, 10) : '');
const csv = (rows) => {
  if (!rows.length) return 'No data\n';
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  return [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(esc).join(','))].join('\n');
};

const builders = {
  batches: async (db) => (await db.batch.findMany({ include: { product: true, manufacturedAt: true, stock: true }, orderBy: { createdAt: 'desc' } }))
    .map((b) => ({ BatchID: b.batchCode, Product: b.product.name, SKU: b.product.sku, Factory: b.manufacturedAt.name, Produced: d(b.productionDate), Expiry: d(b.expiryDate), InitialQty: b.quantity, CurrentQty: b.stock.reduce((s, x) => s + x.quantity, 0), Status: b.status })),
  shipments: async (db) => (await db.shipment.findMany({ include: { source: true, destination: true, items: true }, orderBy: { createdAt: 'desc' } }))
    .map((s) => ({ ShipmentID: s.shipmentCode, From: s.source.name, To: s.destination.name, Batches: s.items.length, TotalQty: s.items.reduce((a, i) => a + i.quantity, 0), Status: s.status, Dispatched: d(s.dispatchDate), Expected: d(s.expectedDelivery), Delivered: d(s.deliveredAt), Carrier: s.carrier })),
  inspections: async (db) => (await db.inspection.findMany({ include: { batch: true, inspector: true }, orderBy: { inspectedAt: 'desc' } }))
    .map((i) => ({ Date: d(i.inspectedAt), BatchID: i.batch.batchCode, Inspector: i.inspector.name, Result: i.result, Notes: i.notes })),
  defects: async (db) => (await db.defectCase.findMany({ include: { batch: true, actions: true }, orderBy: { createdAt: 'desc' } }))
    .map((c) => ({ CaseID: c.caseCode, BatchID: c.batch.batchCode, Type: c.defectType, Severity: c.severity, Status: c.status, Actions: c.actions.length, Opened: d(c.createdAt) })),
};

r.get('/:type', async (req, res) => {
  const build = builders[req.params.type];
  if (!build) return res.status(404).json({ message: 'Unknown report' });
  let rows;
  try { rows = await build(req.db); } catch (e) { console.error(e); return res.status(500).json({ message: 'Could not build report' }); }
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=traceiq-${req.params.type}-${d(new Date())}.csv`);
    return res.send(csv(rows));
  }
  res.json(rows);
});

export default r;
