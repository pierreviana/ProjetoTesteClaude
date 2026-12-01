// Development seed: the "Empresa Padrão" company, 10 fictitious customers and
// 10 products (no images) in it, the dev admin user as GLOBAL administrator
// (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD from .env) and the extra global
// administrators listed in SEED_GLOBAL_EMAILS.
// Run with `npm run db:seed` (prisma db seed, configured in prisma.config.ts).
//
// - Data goes through the same Zod schema as the app, so it obeys the business
//   rules (agent_docs/business-rules.md): trimmed names, lowercase emails,
//   digits-only phones.
// - Idempotent: customers upsert by email, products by a fixed seed id, so
//   running it twice does not duplicate rows.
// - All emails use example.com (reserved for documentation) — no real people.
// - SEED_ADMIN_ONLY=1 (production, agent_docs/deploy.md): only the admin and
//   the global promotions — no fictitious customers/products.
// - Does not import lib/prisma.ts: that module is `server-only` (Next.js only).
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { createCustomerSchema } from "../lib/customers/schema";
import { createProductSchema } from "../lib/products/schema";
import { hashPassword } from "../lib/auth/password";
import { createUserSchema } from "../lib/users/schema";

const customers = [
  { name: "Ana Souza", email: "ana.souza@example.com", phone: "(11) 91234-5678", active: true },
  { name: "Bruno Oliveira", email: "bruno.oliveira@example.com", phone: "(21) 3456-7890", active: true },
  { name: "Carla Mendes", email: "carla.mendes@example.com", phone: "", active: true },
  { name: "Diego Ferreira", email: "Diego.Ferreira@Example.com", phone: "(31) 99876-5432", active: false },
  { name: "Eduarda Lima", email: "eduarda.lima@example.com", phone: "(41) 3222-1100", active: true },
  { name: "Felipe Costa", email: "felipe.costa@example.com", phone: "(51) 98888-7777", active: true },
  { name: "Gabriela Rocha", email: "gabriela.rocha@example.com", phone: "", active: false },
  { name: "Henrique Alves", email: "henrique.alves@example.com", phone: "(61) 3333-4444", active: true },
  { name: "Isabela Martins", email: "isabela.martins@example.com", phone: "(71) 99191-2020", active: true },
  { name: "João Pereira", email: "joao.pereira@example.com", phone: "(81) 98765-1234", active: true },
];

// Fixed ids (valid cuid shape) make product upserts idempotent.
const products = [
  { id: "cseedprod0001", name: "Café torrado em grãos", description: "Torra média, 100% arábica.", price: "39,90", unit: "KG" },
  { id: "cseedprod0002", name: "Arroz agulhinha tipo 1", description: "", price: "27,50", unit: "PCT" },
  { id: "cseedprod0003", name: "Azeite extravirgem", description: "Garrafa de vidro, acidez ≤ 0,5%.", price: "49,99", unit: "UN" },
  { id: "cseedprod0004", name: "Ovos brancos", description: "Categoria A, grandes.", price: "14,90", unit: "DZ" },
  { id: "cseedprod0005", name: "Leite integral", description: "", price: "5,79", unit: "L" },
  { id: "cseedprod0006", name: "Tábua de pinus", description: "Aparelhada, 2,5 cm de espessura.", price: "18,40", unit: "M" },
  { id: "cseedprod0007", name: "Piso cerâmico 60x60", description: "Acabamento acetinado.", price: "1.249,00", unit: "M2" },
  { id: "cseedprod0008", name: "Areia média lavada", description: "Entrega a granel.", price: "180,00", unit: "M3" },
  { id: "cseedprod0009", name: "Parafuso sextavado 1/4\"", description: "Caixa com 100 unidades, aço zincado.", price: "32,00", unit: "CX" },
  { id: "cseedprod0010", name: "Caneta esferográfica azul", description: "", price: "2,50", unit: "UN" },
];

// Same fixed id as the multi_company migration ("Empresa Padrão").
const DEFAULT_COMPANY_ID = "cdefaultcompany0000000001";

async function main(): Promise<void> {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const adminOnly = process.env.SEED_ADMIN_ONLY === "1";

  try {
    if (!adminOnly) await seedDemoRegistry(prisma);
    await seedAdmins(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

async function seedDemoRegistry(prisma: PrismaClient): Promise<void> {
  {
    await prisma.company.upsert({
      where: { id: DEFAULT_COMPANY_ID },
      create: {
        id: DEFAULT_COMPANY_ID,
        cnpj: "11222333000181",
        legalName: "Empresa Padrão",
        tradeName: "Empresa Padrão",
        cep: "00000000",
        street: "A definir",
        number: "S/N",
        district: "A definir",
        city: "A definir",
        state: "SP",
      },
      update: {},
    });
    for (const raw of customers) {
      const data = createCustomerSchema.parse(raw);
      await prisma.customer.upsert({
        where: { companyId_email: { companyId: DEFAULT_COMPANY_ID, email: data.email } },
        create: { ...data, companyId: DEFAULT_COMPANY_ID },
        update: data,
      });
    }
    for (const { id, ...raw } of products) {
      const data = createProductSchema.parse(raw);
      await prisma.product.upsert({ where: { id }, create: { id, ...data, companyId: DEFAULT_COMPANY_ID }, update: data });
    }
    const [customerTotal, productTotal] = await Promise.all([prisma.customer.count(), prisma.product.count()]);
    console.log(
      `Seed ok: ${customers.length} customers and ${products.length} products upserted ` +
        `(${customerTotal} customers, ${productTotal} products in the tables).`,
    );
  }
}

async function seedAdmins(prisma: PrismaClient): Promise<void> {
  {

    // Dev admin: .env is the source of truth, so re-running resets its password.
    const adminEmail = process.env.SEED_ADMIN_EMAIL;
    const adminPassword = process.env.SEED_ADMIN_PASSWORD;
    if (adminEmail && adminPassword) {
      const admin = createUserSchema.parse({
        name: "Administrador",
        email: adminEmail,
        password: adminPassword,
        passwordConfirm: adminPassword,
        active: true,
        role: "GLOBAL",
      });
      const passwordHash = await hashPassword(admin.password);
      await prisma.user.upsert({
        where: { email: admin.email },
        // The seed admin is a GLOBAL administrator (no company).
        create: { name: admin.name, email: admin.email, active: true, passwordHash, role: "GLOBAL", companyId: null },
        update: { active: true, passwordHash, role: "GLOBAL", companyId: null },
      });
      console.log(`Seed ok: admin user ${admin.email} (password from SEED_ADMIN_PASSWORD).`);
    } else {
      console.log("Seed: SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD not set — admin user skipped.");
    }

    // Existing users promoted to GLOBAL administrators (comma-separated e-mails in
    // .env, so no personal e-mail is committed). Users not found are reported.
    const globalEmails = (process.env.SEED_GLOBAL_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    for (const email of globalEmails) {
      const { count } = await prisma.user.updateMany({ where: { email }, data: { role: "GLOBAL", companyId: null } });
      console.log(count ? `Seed ok: ${email} is a global administrator.` : `Seed: ${email} not found — not promoted.`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
