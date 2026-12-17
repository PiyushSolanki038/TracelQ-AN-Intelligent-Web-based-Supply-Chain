import { PrismaClient } from '@prisma/client';

// Cloud DB can be slow: give interactive transactions more time (default is only 5s)
export const prisma = new PrismaClient({ transactionOptions: { maxWait: 15000, timeout: 30000 } });

/* Multi-company data isolation.
   scoped(companyId) returns a Prisma client that automatically adds `companyId` to every
   read, write and filter on company-owned tables — so one company can never read or
   change another company's records, even if a route forgets to filter. */
const SCOPED = new Set(['User', 'Product', 'Location', 'Batch', 'Shipment', 'DefectCase', 'AuditLog', 'Inspection', 'MovementEvent', 'BatchStock', 'Counter', 'BatchInput']);
const WHERE_OPS = new Set(['findMany', 'findFirst', 'findFirstOrThrow', 'findUnique', 'findUniqueOrThrow', 'count', 'groupBy', 'aggregate', 'update', 'updateMany', 'delete', 'deleteMany']);
const cache = new Map();

export function scoped(companyId) {
  if (!companyId) throw new Error('companyId is required for a scoped client');
  if (cache.has(companyId)) return cache.get(companyId);
  const client = prisma.$extends({
    name: 'company-scope',
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!SCOPED.has(model)) return query(args);
          const a = { ...args };
          if (WHERE_OPS.has(operation)) a.where = { ...(a.where || {}), companyId };
          if (operation === 'create') a.data = { ...a.data, companyId };
          if (operation === 'createMany') a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d) => ({ ...d, companyId }));
          if (operation === 'upsert') { a.where = { ...a.where, companyId }; a.create = { ...a.create, companyId }; }
          return query(a);
        },
      },
    },
  });
  if (cache.size > 200) cache.clear();
  cache.set(companyId, client);
  return client;
}
