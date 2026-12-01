// Sample data (fictitious) for a demo/production environment, requested by the
// developer on 2026-12-01: in "Empresa Padrão" — 10 customers, 50 products,
// 10 users and 20 closed sales — plus 9 empty fictitious companies (10 in all).
//
// Run (production, agent_docs/deploy.md — only with explicit authorization):
//   node --env-file=.env.neon --import tsx prisma/seed-sample.ts
// Locally: `npm run db:seed:sample`.
//
// - Idempotent: companies upsert by CNPJ, customers/users by e-mail, products
//   by fixed id; sales are only added until the company has 20 closed sales.
// - Same Zod schemas as the app, so every record obeys the business rules.
// - Users get SEED_DEMO_PASSWORD (never printed). All e-mails use example.com;
//   CPFs/CNPJs are random but check-digit valid.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type ProductUnit } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/auth/password";
import { isValidCnpj } from "../lib/companies/cnpj";
import { companySchema } from "../lib/companies/schema";
import { createCustomerSchema } from "../lib/customers/schema";
import { createProductSchema } from "../lib/products/schema";
import { itemAmounts } from "../lib/sales/calc";
import { isValidCpf } from "../lib/sales/cpf";
import { scaledToString, stringToScaled } from "../lib/sales/decimal";

const TARGET_COMPANY_ID = "cdefaultcompany0000000001"; // "Empresa Padrão" (multi_company migration)
const TARGET_SALES = 20;
const CANCELLED_SALES = 4;

const COMPANIES = [
  { legalName: "Mercadinho Bom Preço LTDA", tradeName: "Bom Preço", city: "Campinas", state: "SP", district: "Centro" },
  { legalName: "Casa & Construção Materiais LTDA", tradeName: "Casa & Construção", city: "Curitiba", state: "PR", district: "Batel" },
  { legalName: "Papelaria Ponto Final ME", tradeName: "Ponto Final", city: "Belo Horizonte", state: "MG", district: "Savassi" },
  { legalName: "Distribuidora Sol Nascente S.A.", tradeName: "Sol Nascente", city: "Salvador", state: "BA", district: "Pituba" },
  { legalName: "Empório Serra Verde LTDA", tradeName: "Serra Verde", city: "Florianópolis", state: "SC", district: "Trindade" },
  { legalName: "Tech Center Informática LTDA", tradeName: "Tech Center", city: "Recife", state: "PE", district: "Boa Viagem" },
  { legalName: "Farmácia Vida Plena LTDA", tradeName: "Vida Plena", city: "Goiânia", state: "GO", district: "Setor Bueno" },
  { legalName: "Atacado Rio Claro EIRELI", tradeName: "Rio Claro", city: "Porto Alegre", state: "RS", district: "Moinhos de Vento" },
  { legalName: "Loja Estrela do Norte LTDA", tradeName: "Estrela do Norte", city: "Belém", state: "PA", district: "Nazaré", active: false },
] as const;

const CUSTOMERS = [
  { name: "Mariana Albuquerque", phone: "(11) 98123-4567" },
  { name: "Ricardo Fontes", phone: "(19) 3232-1010" },
  { name: "Tatiane Moura", phone: "" },
  { name: "Leonardo Sampaio", phone: "(21) 99876-1122" },
  { name: "Vanessa Cardoso", phone: "(31) 3344-5566" },
  { name: "Paulo Henrique Dias", phone: "(41) 98888-3030", active: false },
  { name: "Renata Brito", phone: "(51) 99191-7070" },
  { name: "Otávio Lacerda", phone: "" },
  { name: "Sabrina Queiroz", phone: "(61) 3030-4040" },
  { name: "Fábio Nogueira", phone: "(71) 98765-4321" },
];

const USERS = [
  { name: "Amanda Prado" },
  { name: "Bernardo Leal" },
  { name: "Carolina Viana" },
  { name: "Daniel Furtado" },
  { name: "Elaine Matos" },
  { name: "Gustavo Rezende" },
  { name: "Helena Siqueira" },
  { name: "Igor Batista" },
  { name: "Jéssica Paiva" },
  { name: "Kléber Antunes", active: false },
];

// 50 products: 10 kinds × 5 variants, priced from a base.
const PRODUCT_KINDS: { name: string; unit: ProductUnit; base: number; variants: string[]; description: string }[] = [
  { name: "Café", unit: "PCT", base: 18.9, variants: ["tradicional 500 g", "extraforte 500 g", "descafeinado 250 g", "gourmet 250 g", "em cápsulas c/ 10"], description: "Torrado e moído." },
  { name: "Arroz", unit: "PCT", base: 24.5, variants: ["branco 5 kg", "integral 1 kg", "parboilizado 5 kg", "arbóreo 1 kg", "basmati 1 kg"], description: "Tipo 1." },
  { name: "Feijão", unit: "KG", base: 8.9, variants: ["carioca", "preto", "fradinho", "branco", "rajado"], description: "Grãos selecionados." },
  { name: "Azeite", unit: "UN", base: 32.9, variants: ["extravirgem 500 ml", "extravirgem 250 ml", "composto 500 ml", "orgânico 500 ml", "trufado 250 ml"], description: "Garrafa de vidro." },
  { name: "Detergente", unit: "UN", base: 2.79, variants: ["neutro 500 ml", "limão 500 ml", "maçã 500 ml", "coco 500 ml", "concentrado 1 L"], description: "Lava-louças." },
  { name: "Cimento", unit: "UN", base: 36.0, variants: ["CP II 50 kg", "CP III 50 kg", "CP IV 50 kg", "branco 25 kg", "refratário 25 kg"], description: "Saco." },
  { name: "Tinta acrílica", unit: "L", base: 21.5, variants: ["branca fosca", "branca acetinada", "cinza", "areia", "verde"], description: "Uso interno e externo." },
  { name: "Caderno", unit: "UN", base: 14.9, variants: ["10 matérias", "1 matéria", "brochura 96 fls", "espiral 200 fls", "universitário"], description: "Capa dura." },
  { name: "Cabo flexível", unit: "M", base: 2.2, variants: ["1,5 mm²", "2,5 mm²", "4 mm²", "6 mm²", "10 mm²"], description: "Vendido por metro." },
  { name: "Água mineral", unit: "UN", base: 2.5, variants: ["500 ml", "1,5 L", "com gás 500 ml", "5 L", "galão 20 L"], description: "Sem conservantes." },
];

/** Deterministic pseudo-random numbers (same data on every run). */
function rng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function checkDigit(numbers: number[], weights: number[]): number {
  const rest = numbers.reduce((total, n, index) => total + n * weights[index]!, 0) % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function fakeCnpj(random: () => number): string {
  const base = [...Array.from({ length: 8 }, () => Math.floor(random() * 10)), 0, 0, 0, 1];
  const d1 = checkDigit(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = checkDigit([...base, d1], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const cnpj = [...base, d1, d2].join("");
  if (!isValidCnpj(cnpj)) throw new Error("generated an invalid CNPJ");
  return cnpj;
}

function fakeCpf(random: () => number): string {
  const base = Array.from({ length: 9 }, () => Math.floor(random() * 10));
  const digit = (numbers: number[]) => {
    const sum = numbers.reduce((total, n, index) => total + n * (numbers.length + 1 - index), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = digit(base);
  const cpf = [...base, d1, digit([...base, d1])].join("");
  if (!isValidCpf(cpf)) throw new Error("generated an invalid CPF");
  return cpf;
}

function slug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, ".");
}

function money(value: number): string {
  return value.toFixed(2).replace(".", ",");
}

async function main(): Promise<void> {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  if (!demoPassword) throw new Error("SEED_DEMO_PASSWORD is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const random = rng(20261201);

  try {
    const company = await prisma.company.findUnique({ where: { id: TARGET_COMPANY_ID }, select: { id: true } });
    if (!company) throw new Error('"Empresa Padrão" not found');
    const companyId = company.id;

    // 9 extra (empty) companies.
    for (const [index, raw] of COMPANIES.entries()) {
      const data = companySchema.parse({
        cnpj: fakeCnpj(rng(9000 + index)),
        legalName: raw.legalName,
        tradeName: raw.tradeName,
        cep: String(10000000 + index * 7654321).slice(0, 8),
        street: `Rua das Flores`,
        number: String(100 + index * 37),
        complement: index % 3 === 0 ? "Sala 2" : "",
        district: raw.district,
        city: raw.city,
        state: raw.state,
        active: "active" in raw ? raw.active : true,
      });
      await prisma.company.upsert({ where: { cnpj: data.cnpj }, create: data, update: {} });
    }

    for (const raw of CUSTOMERS) {
      const data = createCustomerSchema.parse({
        name: raw.name,
        email: `${slug(raw.name)}@example.com`,
        phone: raw.phone,
        active: raw.active ?? true,
      });
      await prisma.customer.upsert({
        where: { companyId_email: { companyId, email: data.email } },
        create: { ...data, companyId },
        update: {},
      });
    }

    let productIndex = 0;
    for (const kind of PRODUCT_KINDS) {
      for (const [variantIndex, variant] of kind.variants.entries()) {
        productIndex++;
        const id = `csampleprod${String(productIndex).padStart(4, "0")}`;
        const data = createProductSchema.parse({
          name: `${kind.name} ${variant}`,
          description: kind.description,
          price: money(kind.base * (1 + variantIndex * 0.35)),
          unit: kind.unit,
        });
        await prisma.product.upsert({ where: { id }, create: { id, ...data, companyId }, update: {} });
      }
    }

    const passwordHash = await hashPassword(demoPassword);
    for (const user of USERS) {
      const email = `${slug(user.name)}@example.com`;
      await prisma.user.upsert({
        where: { email },
        create: { name: user.name.toUpperCase(), email, passwordHash, active: user.active ?? true, role: "EMPRESA", companyId },
        update: {},
      });
    }

    // Closed sales over the last 30 days, until the company has TARGET_SALES.
    const closed = await prisma.sale.count({ where: { companyId, status: { in: ["FINALIZADA", "CANCELADA"] } } });
    const [sellers, customers, products] = await Promise.all([
      prisma.user.findMany({ where: { companyId, active: true }, select: { id: true }, orderBy: { email: "asc" } }),
      prisma.customer.findMany({ where: { companyId, active: true }, select: { id: true, name: true }, orderBy: { email: "asc" } }),
      prisma.product.findMany({ where: { companyId }, select: { id: true, name: true, unit: true, price: true }, orderBy: { id: "asc" } }),
    ]);
    const toCreate = Math.max(0, TARGET_SALES - closed);
    if (toCreate > 0 && (!sellers.length || !products.length)) throw new Error("no sellers/products for the sales");
    const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;

    for (let index = 0; index < toCreate; index++) {
      const seller = pick(sellers);
      const customer = random() < 0.75 ? pick(customers) : null; // some "Consumidor final"
      const closedAt = new Date(Date.now() - Math.floor(random() * 30) * 86_400_000 - Math.floor(random() * 9) * 3_600_000);
      const status = index < toCreate - CANCELLED_SALES || toCreate <= CANCELLED_SALES ? "FINALIZADA" : "CANCELADA";

      const lines = Array.from({ length: 1 + Math.floor(random() * 5) }, (_, lineIndex) => {
        const product = pick(products);
        const quantityMilli = BigInt(1 + Math.floor(random() * 6)) * 1000n;
        const unitPriceCents = stringToScaled(product.price.toFixed(2), 2);
        const discountPercent = random() < 0.2 ? 500n : null; // 5% on some items
        const amounts = itemAmounts({ quantityMilli, unitPriceCents, discountPercentHundredths: discountPercent });
        if (!amounts.ok) throw new Error("invalid sample item");
        return {
          seq: lineIndex + 1,
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          quantity: scaledToString(quantityMilli, 3),
          unitPrice: product.price,
          discountPercent: discountPercent ? scaledToString(discountPercent, 2) : null,
          discountAmount: scaledToString(amounts.discountCents, 2),
          total: scaledToString(amounts.totalCents, 2),
          totalCents: amounts.totalCents,
        };
      });
      const totalCents = lines.reduce((sum, line) => sum + line.totalCents, 0n);

      await prisma.sale.create({
        data: {
          companyId,
          status,
          operatorId: seller.id,
          sellerId: seller.id,
          customerId: customer?.id ?? null,
          customerName: customer?.name ?? null,
          cpf: random() < 0.3 ? fakeCpf(random) : null,
          total: scaledToString(totalCents, 2),
          createdAt: new Date(closedAt.getTime() - 12 * 60_000),
          finishedAt: closedAt,
          items: { create: lines.map((line) => ({ ...line, totalCents: undefined })) },
        },
      });
    }

    const counts = await Promise.all([
      prisma.company.count(),
      prisma.customer.count({ where: { companyId } }),
      prisma.product.count({ where: { companyId } }),
      prisma.user.count({ where: { companyId } }),
      prisma.sale.count({ where: { companyId } }),
    ]);
    console.log(
      `Sample: ${counts[0]} empresas; Empresa Padrão com ${counts[1]} clientes, ${counts[2]} produtos, ` +
        `${counts[3]} usuários, ${counts[4]} vendas (${toCreate} vendas novas).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
