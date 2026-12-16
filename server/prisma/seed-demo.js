// Demo dataset for the project review: `npm run db:demo`
// ⚠️ Deletes all products, batches, shipments, inspections, defects and audit logs, then rebuilds a full scenario.
import 'dotenv/config';
import { prisma, scoped } from '../src/config/prisma.js';
import { supabaseAdmin } from '../src/config/supabase.js';

let db; // company-scoped client, set in main()
const DEMO_PASSWORD = 'Demo@12345';
const ago = (days, hours = 10) => { const d = new Date(Date.now() - days * 86400000); d.setHours(hours, 0, 0, 0); return d; };
const ahead = (days) => new Date(Date.now() + days * 86400000);
const seq = {};
const code = (p) => { seq[p] = (seq[p] || 0) + 1; return `TRQ-${p}-${new Date().getFullYear()}-${String(seq[p]).padStart(3, '0')}`; };

async function ensureUser(email, name, role, locationId) {
  let id;
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password: DEMO_PASSWORD, email_confirm: true });
  if (error) {
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    id = list.users.find((u) => u.email === email)?.id;
    if (!id) throw error;
  } else id = data.user.id;
  return db.user.upsert({
    where: { email },
    update: { name, role, locationId, supabaseUserId: id, isActive: true },
    create: { email, name, role, locationId, supabaseUserId: id },
  });
}

async function main() {
  const owner = await prisma.user.findFirst({ where: { email: process.env.SEED_ADMIN_EMAIL }, include: { company: true } });
  if (!owner) throw new Error('Run `npm run db:seed` first to create the company and admin user.');
  db = scoped(owner.companyId);
  console.log(`🏢 Loading demo data into ${owner.company.name}`);
  console.log('🧹 Clearing operational data…');
  await db.$transaction([
    db.auditLog.deleteMany(), db.recallAction.deleteMany(), db.defectCase.deleteMany(),
    db.inspection.deleteMany(), db.movementEvent.deleteMany(), db.shipmentItem.deleteMany(),
    db.shipment.deleteMany(), db.batchStock.deleteMany(), db.batch.deleteMany(),
    db.product.deleteMany(), db.counter.deleteMany(),
    db.user.updateMany({ data: { locationId: null } }), db.location.deleteMany(),
  ]);

  const admin = owner;

  console.log('📍 Locations…');
  const L = {};
  for (const [k, name, type, address, contact, latitude, longitude] of [
    ['FA', 'Factory A — Rajkot', 'FACTORY', 'GIDC Metoda, Rajkot, Gujarat', 'Ramesh Patel · 98250 11223', 22.2734, 70.6427],
    ['FB', 'Factory B — Vadodara', 'FACTORY', 'Makarpura GIDC, Vadodara, Gujarat', 'Sneha Shah · 98250 44556', 22.2568, 73.1931],
    ['WA', 'Warehouse A — Ahmedabad', 'WAREHOUSE', 'Changodar Industrial Estate, Ahmedabad', 'Imran Sheikh · 99099 12121', 22.9286, 72.4429],
    ['WB', 'Warehouse B — Surat', 'WAREHOUSE', 'Sachin GIDC, Surat, Gujarat', 'Kiran Desai · 99099 34343', 21.0836, 72.8846],
    ['DC', 'Mumbai Distribution Centre', 'DISTRIBUTION_CENTER', 'Bhiwandi Logistics Park, Thane', 'Anil Rao · 98200 56565', 19.2813, 73.0483],
  ]) L[k] = await db.location.create({ data: { name, type, address, contact, latitude, longitude } });

  console.log('👥 Demo users (password: ' + DEMO_PASSWORD + ')…');
  const U = {
    admin,
    prod: await ensureUser('production@traceiq.com', 'Priya Mehta', 'PRODUCTION_MANAGER', L.FA.id),
    wh: await ensureUser('warehouse@traceiq.com', 'Rahul Verma', 'WAREHOUSE_MANAGER', L.WA.id),
    dist: await ensureUser('distributor@traceiq.com', 'Arjun Nair', 'DISTRIBUTOR', L.DC.id),
    qi: await ensureUser('quality@traceiq.com', 'Neha Joshi', 'QUALITY_INSPECTOR', null),
  };

  console.log('📦 Products…');
  const P = {};
  for (const [k, name, sku, category, description] of [
    ['CB', 'Classic Biscuits', 'CB-001', 'Bakery', 'Butter biscuits, 200 g family pack'],
    ['CW', 'Cream Wafers', 'CW-002', 'Bakery', 'Vanilla cream wafers, 150 g'],
    ['SC', 'Salted Crackers', 'SC-003', 'Snacks', 'Baked salted crackers, 120 g'],
  ]) P[k] = await db.product.create({ data: { name, sku, category, description, createdAt: ago(20) } });

  const audit = (userId, action, entityType, entityId, details, at) => db.auditLog.create({ data: { userId, action, entityType, entityId, details, timestamp: at } });

  async function batch(product, factory, qty, days, expiryInDays = 180, notes) {
    const at = ago(days, 9);
    const b = await db.batch.create({ data: {
      batchCode: code('BAT'), productId: product.id, quantity: qty, productionDate: at, expiryDate: ahead(expiryInDays),
      manufacturedAtId: factory.id, createdById: U.prod.id, notes, createdAt: at,
    } });
    await db.batchStock.create({ data: { batchId: b.id, locationId: factory.id, quantity: qty } });
    await db.movementEvent.create({ data: { batchId: b.id, eventType: 'CREATED', toLocationId: factory.id, quantity: qty, userId: U.prod.id, note: `Produced at ${factory.name}`, timestamp: at } });
    await audit(U.prod.id, 'CREATE', 'Batch', b.id, { batchCode: b.batchCode, quantity: qty }, at);
    return b;
  }

  async function inspect(b, result, days, notes, user = U.qi) {
    const at = ago(days, 12);
    const checklist = ['Packaging intact', 'Labels & batch code correct', 'Weight within tolerance', 'No contamination / foreign matter', 'Temperature log OK']
      .map((item, i) => ({ item, ok: result === 'PASSED' || i < (result === 'FAILED' ? 2 : 4) }));
    const i = await db.inspection.create({ data: { batchId: b.id, inspectorId: user.id, result, checklist, notes, inspectedAt: at } });
    await audit(user.id, 'CREATE', 'Inspection', i.id, { batch: b.batchCode, result }, at);
    if (result === 'FAILED') {
      await db.batch.update({ where: { id: b.id }, data: { status: 'ON_HOLD' } });
      const q = await db.batchStock.aggregate({ where: { batchId: b.id }, _sum: { quantity: true } });
      await db.movementEvent.create({ data: { batchId: b.id, eventType: 'HOLD', quantity: q._sum.quantity || 0, userId: user.id, note: 'Auto-hold: failed quality inspection', timestamp: at } });
    }
  }

  // ship → dispatch (daysAgo) → optional deliver (daysAgo, receivedQty)
  async function ship(b, from, to, qty, { created, dispatched, delivered, received, status, expected, carrier = 'BlueDart', user = U.wh }) {
    const s = await db.shipment.create({ data: {
      shipmentCode: code('SHP'), sourceId: from.id, destinationId: to.id, carrier, reference: `LR-${Math.floor(100000 + Math.random() * 899999)}`,
      expectedDelivery: expected, status: 'PLANNED', createdAt: ago(created, 8), items: { create: [{ batchId: b.id, quantity: qty }] },
    }, include: { items: true } });
    if (dispatched != null) {
      await db.batchStock.update({ where: { batchId_locationId: { batchId: b.id, locationId: from.id } }, data: { quantity: { decrement: qty } } });
      await db.movementEvent.create({ data: { batchId: b.id, eventType: 'DISPATCHED', fromLocationId: from.id, toLocationId: to.id, quantity: qty, shipmentId: s.id, userId: user.id, timestamp: ago(dispatched, 11) } });
      await db.shipment.update({ where: { id: s.id }, data: { status: status || 'IN_TRANSIT', dispatchDate: ago(dispatched, 11) } });
    }
    if (delivered != null) {
      const got = received ?? qty;
      await db.shipmentItem.update({ where: { id: s.items[0].id }, data: { receivedQuantity: got } });
      await db.batchStock.upsert({
        where: { batchId_locationId: { batchId: b.id, locationId: to.id } },
        update: { quantity: { increment: got } }, create: { batchId: b.id, locationId: to.id, quantity: got },
      });
      await db.movementEvent.create({ data: { batchId: b.id, eventType: 'RECEIVED', fromLocationId: from.id, toLocationId: to.id, quantity: got, shipmentId: s.id, userId: user.id, timestamp: ago(delivered, 15) } });
      let discrepancyNote = null;
      if (got < qty) {
        discrepancyNote = `${qty - got} units short — cartons crushed in transit`;
        await db.movementEvent.create({ data: { batchId: b.id, eventType: 'ADJUSTED', toLocationId: to.id, quantity: qty - got, shipmentId: s.id, userId: user.id, note: 'Shortage / damage reported on receipt: cartons crushed in transit', timestamp: ago(delivered, 15) } });
      }
      await db.shipment.update({ where: { id: s.id }, data: { status: 'DELIVERED', deliveredAt: ago(delivered, 15), discrepancyNote } });
    }
    await audit(user.id, 'STATUS_CHANGE', 'Shipment', s.id, { shipmentCode: s.shipmentCode, to: delivered != null ? 'DELIVERED' : status || (dispatched != null ? 'IN_TRANSIT' : 'PLANNED') }, ago(delivered ?? dispatched ?? created, 15));
    return s;
  }

  console.log('🏭 Batches, shipments, inspections…');
  // Story 1 — defective batch that already reached a distributor (the recall demo)
  const b1 = await batch(P.CB, L.FA, 5000, 13, 170, 'Line 2 · Night shift · Flour lot FL-7781');
  await inspect(b1, 'PASSED', 12, 'Routine release inspection — all checks OK');
  await ship(b1, L.FA, L.WA, 3000, { created: 12, dispatched: 11, delivered: 10, expected: ago(10) });
  await ship(b1, L.WA, L.DC, 1200, { created: 9, dispatched: 8, delivered: 7, expected: ago(7), user: U.wh });
  await inspect(b1, 'FAILED', 3, 'Customer complaint: foreign particles found in 2 sampled packs from Mumbai DC');
  const dc = await db.defectCase.create({ data: {
    caseCode: code('DEF'), batchId: b1.id, defectType: 'Foreign matter contamination', severity: 'HIGH', status: 'INVESTIGATING',
    description: 'Metal fragments found in sampled packs. Suspected sieve failure on Line 2 during night shift.', createdAt: ago(2, 14),
  } });
  await db.batch.update({ where: { id: b1.id }, data: { status: 'DEFECTIVE' } });
  await db.recallAction.create({ data: { defectCaseId: dc.id, locationId: L.DC.id, actionType: 'RECALL', quantity: 1200, status: 'IN_PROGRESS', note: 'Pull all stock from retail dispatch; return to Warehouse A', createdAt: ago(2, 15) } });
  await db.recallAction.create({ data: { defectCaseId: dc.id, locationId: L.WA.id, actionType: 'HOLD', quantity: 1800, status: 'COMPLETED', note: 'Quarantine rack Q-3', createdAt: ago(2, 15) } });
  await db.recallAction.create({ data: { defectCaseId: dc.id, locationId: L.FA.id, actionType: 'HOLD', quantity: 2000, status: 'PENDING', createdAt: ago(1, 10) } });
  await audit(U.qi.id, 'CREATE', 'DefectCase', dc.id, { caseCode: dc.caseCode, severity: 'HIGH' }, ago(2, 14));

  // Story 2 — delivered with a shortage, plus one shipment in transit
  const b2 = await batch(P.CW, L.FB, 8000, 10, 120);
  await inspect(b2, 'PASSED', 9, 'All checks OK');
  await ship(b2, L.FB, L.WB, 4000, { created: 7, dispatched: 6, delivered: 5, received: 3950, expected: ago(5), carrier: 'Delhivery' });
  await ship(b2, L.FB, L.WA, 2000, { created: 3, dispatched: 2, status: 'IN_TRANSIT', expected: ahead(1), carrier: 'Gati' });

  // Story 3 — delayed shipment (past expected date)
  const b3 = await batch(P.SC, L.FA, 6000, 7, 200);
  await inspect(b3, 'PASSED', 6, 'Release inspection OK');
  await ship(b3, L.FA, L.DC, 2500, { created: 6, dispatched: 5, status: 'DELAYED', expected: ago(2), carrier: 'VRL Logistics' });
  await db.batchStock.update({ where: { batchId_locationId: { batchId: b3.id, locationId: L.FA.id } }, data: { quantity: { decrement: 40 } } });
  await db.movementEvent.create({ data: { batchId: b3.id, eventType: 'ADJUSTED', toLocationId: L.FA.id, quantity: 40, userId: U.prod.id, note: 'Damaged / lost stock: forklift damage in storage', timestamp: ago(3, 16) } });

  // Story 4 — fresh batch awaiting review + planned shipment
  const b4 = await batch(P.CB, L.FA, 4000, 2, 175);
  await inspect(b4, 'NEEDS_REVIEW', 1, 'Moisture reading slightly above target — retest scheduled');
  await ship(b4, L.FA, L.WB, 1000, { created: 0 });

  // Story 5 — expiring soon
  const b5 = await batch(P.CW, L.FB, 3000, 4, 10);
  await inspect(b5, 'PASSED', 3, 'Short shelf-life promo batch');

  for (const [p, v] of Object.entries(seq)) await db.counter.create({ data: { key: `${owner.companyId}:${p}-${new Date().getFullYear()}`, value: v } });

  console.log('\n✅ Demo data ready.');
  console.log('   Admin:        ' + admin.email);
  console.log('   Production:   production@traceiq.com  /  ' + DEMO_PASSWORD);
  console.log('   Warehouse:    warehouse@traceiq.com   /  ' + DEMO_PASSWORD + '  (Warehouse A)');
  console.log('   Distributor:  distributor@traceiq.com /  ' + DEMO_PASSWORD + '  (Mumbai DC)');
  console.log('   Quality:      quality@traceiq.com     /  ' + DEMO_PASSWORD);
  console.log('   Try tracing:  TRQ-BAT-' + new Date().getFullYear() + '-001');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
