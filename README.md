# TraceIQ — Supply Chain Traceability & Quality Management

Stack: Vite + React + Tailwind | Express + Prisma | Supabase (Postgres + Auth + Storage)

## First-time setup
1. `server/.env` and `client/.env` filled (see `.env.example` files)
2. Server:
   ```bash
   cd server
   npm install
   npx prisma migrate dev --name init
   npm run db:seed      # admin user
   npm run dev
   ```
3. Supabase SQL Editor (once):
   ```sql
   ALTER TABLE "BatchStock" ADD CONSTRAINT stock_non_negative CHECK (quantity >= 0);
   ```
4. Supabase Storage → New bucket `inspections` (Private) — for inspection attachments
5. Client: `cd client && npm install && npm run dev` → http://localhost:5173

## Update v3 (after pulling new code)
```bash
cd server
npm install                              # adds jose (fast local token check)
npx prisma migrate dev --name receipts   # partial receipt fields
npm run db:demo                          # ⚠️ wipes operational data, loads the full demo story
cd ../client && npm install              # adds jsbarcode
```

## Demo logins (after `npm run db:demo`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@traceiq.com | Admin@12345 |
| Production Manager | production@traceiq.com | Demo@12345 |
| Warehouse Manager (Warehouse A only) | warehouse@traceiq.com | Demo@12345 |
| Distributor (Mumbai DC only) | distributor@traceiq.com | Demo@12345 |
| Quality Inspector | quality@traceiq.com | Demo@12345 |

## Review demo flow
1. Sign in as admin → Control tower dashboard (KPIs, alerts bell, Ctrl+K)
2. Ctrl+K → type `TRQ-BAT-2026-001` → Trace: Factory A → Warehouse A → Mumbai DC
3. Open defect case `TRQ-DEF-2026-001` → affected destinations + recall actions
4. Shipment `TRQ-SHP-2026-003` → delivered with 50 units short (discrepancy)
5. Shipment `TRQ-SHP-2026-005` → delayed alert
6. Batch → Label → print barcode label
7. Sign in as warehouse@ → sees only Warehouse A shipments
8. Audit Logs → every change recorded

## Multi-company (SaaS) flow
- A company registers at `/signup` → its workspace + first Administrator are created and signed in.
- The Administrator adds employees under **More → Users & roles → Add employee**.
- Every API request is automatically limited to the signed-in user's company (Prisma extension in `server/src/config/prisma.js`).

### Test company created during browser testing
| Company | Role | Email | Password |
|---|---|---|---|
| Shree Ganesh Dairy | Administrator | admin@ganeshdairy.test | Ganesh@2026 |
| Shree Ganesh Dairy | Warehouse Manager | ramesh@ganeshdairy.test | Ramesh@2026 |
