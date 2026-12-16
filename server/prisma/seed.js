// Creates the default company and its first ADMIN user: `npm run db:seed`
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { supabaseAdmin } from '../src/config/supabase.js';

const prisma = new PrismaClient();
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;
const COMPANY = process.env.SEED_COMPANY_NAME || 'Acme Foods Pvt. Ltd.';

async function main() {
  let authUser;
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    authUser = list.users.find((u) => u.email === email);
    if (!authUser) throw error;
  } else authUser = data.user;

  let company = await prisma.company.findFirst({ where: { name: COMPANY } });
  if (!company) company = await prisma.company.create({ data: { name: COMPANY, industry: 'Food & FMCG' } });

  await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN', supabaseUserId: authUser.id, companyId: company.id, isActive: true, pending: false },
    create: { email, name: 'System Admin', role: 'ADMIN', supabaseUserId: authUser.id, companyId: company.id },
  });

  // Database-level safety rule: recorded stock can never go negative
  await prisma.$executeRawUnsafe(`DO $$ BEGIN
    ALTER TABLE "BatchStock" ADD CONSTRAINT stock_non_negative CHECK (quantity >= 0);
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);

  console.log(`✅ ${company.name} — admin ready: ${email}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
