// Demo data for the companies STI and SD (fictitious data only).
// Run with `npm run db:seed:demo`. Idempotent:
//   - customers upsert by (company, e-mail), products by fixed id, users by e-mail;
//   - sales are only created while the company has fewer than 5 closed sales.
// Company users get the password from SEED_DEMO_PASSWORD (.env) — never printed.
// All e-mails use example.com (reserved); CPFs are random but check-digit valid.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type ProductUnit } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/auth/password";
import { createCustomerSchema } from "../lib/customers/schema";
import { createProductSchema } from "../lib/products/schema";
import { itemAmounts } from "../lib/sales/calc";
import { isValidCpf } from "../lib/sales/cpf";
import { scaledToString, stringToScaled } from "../lib/sales/decimal";

type Seed = {
  match: string; // legal or trade name
  key: string; // used in e-mails and fixed ids
  customers: { name: string; phone: string; active?: boolean }[];
  products: { name: string; description: string; price: string; unit: ProductUnit }[];
  users: { name: string; active?: boolean }[];
};

const SEEDS: Seed[] = [
  {
    match: "STI",
    key: "sti",
    customers: [], // STI already has customers and products (former "Empresa Padrão")
    products: [],
    users: [
      { name: "Lucas Andrade" },
      { name: "Fernanda Ribeiro" },
      { name: "Rafael Moreira" },
      { name: "Juliana Castro" },
      { name: "Thiago Nunes", active: false },
    ],
  },
  {
    match: "SD",
    key: "sd",
    customers: [
      { name: "Patrícia Gomes", phone: "(11) 98111-2233" },
      { name: "Marcelo Duarte", phone: "(21) 3333-4455" },
      { name: "Camila Teixeira", phone: "" },
      { name: "Roberto Almeida", phone: "(31) 99222-1100", active: false },
      { name: "Beatriz Farias", phone: "(41) 3030-2020" },
      { name: "Gustavo Pires", phone: "(51) 98765-0099" },
      { name: "Larissa Monteiro", phone: "" },
      { name: "Eduardo Barros", phone: "(61) 99111-4455" },
    ],
    products: [
      { name: "Papel A4 75g", description: "Resma com 500 folhas.", price: "29,90", unit: "PCT" },
      { name: "Caneta gel preta", description: "Ponta 0,7 mm.", price: "4,50", unit: "UN" },
      { name: "Toner compatível", description: "Rende 2.000 páginas.", price: "189,00", unit: "UN" },
      { name: "Grampeador de mesa", description: "Capacidade 25 folhas.", price: "39,90", unit: "UN" },
      { name: "Clips nº 2", description: "Caixa com 100 unidades.", price: "6,80", unit: "CX" },
      { name: "Cabo de rede Cat6", description: "Vendido por metro.", price: "3,20", unit: "M" },
      { name: "Café em pó", description: "Pacote 500 g para copa.", price: "18,90", unit: "PCT" },
      { name: "Álcool 70%", description: "Frasco de 1 litro.", price: "9,99", unit: "L" },
    ],
    users: [
      { name: "Aline Souza" },
      { name: "Bruno Carvalho" },
      { name: "Cíntia Lopes" },
      { name: "Diego Martins" },
      { name: "Elisa Rocha", active: false },
    ],
  },
];

/** Deterministic pseudo-random numbers (same data on every run). */
function rng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function fakeCpf(random: () => number): string {
  const base = Array.from({ length: 9 }, () => Math.floor(random() * 10));
  const digit = (numbers: number[]) => {
    const sum = numbers.reduce((total, n, index) => total + n * (numbers.length + 1 - index), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  const d1 = digit(base);
  const d2 = digit([...base, d1]);
  const cpf = [...base, d1, d2].join("");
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

async function main(): Promise<void> {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  if (!demoPassword) throw new Error("SEED_DEMO_PASSWORD is not set (.env)");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const passwordHash = await hashPassword(demoPassword);

  try {
    for (const [seedIndex, seed] of SEEDS.entries()) {
      const company = await prisma.company.findFirst({
        where: { OR: [{ tradeName: { equals: seed.match, mode: "insensitive" } }, { legalName: { equals: seed.match, mode: "insensitive" } }] },
        select: { id: true },
      });
      if (!company) {
        console.log(`Demo: company "${seed.match}" not found — skipped.`);
        continue;
      }
      const companyId = company.id;

      for (const customer of seed.customers) {
        const data = createCustomerSchema.parse({
          name: customer.name,
          email: `${slug(customer.name)}.${seed.key}@example.com`,
          phone: customer.phone,
          active: customer.active ?? true,
        });
        await prisma.customer.upsert({
          where: { companyId_email: { companyId, email: data.email } },
          create: { ...data, companyId },
          update: data,
        });
      }

      for (const [index, raw] of seed.products.entries()) {
        const id = `cdemo${seed.key}prod${String(index + 1).padStart(4, "0")}`;
        const data = createProductSchema.parse(raw);
        await prisma.product.upsert({ where: { id }, create: { id, ...data, companyId }, update: data });
      }

      for (const user of seed.users) {
        const email = `${slug(user.name)}.${seed.key}@example.com`;
        await prisma.user.upsert({
          where: { email },
          create: { name: user.name.toUpperCase(), email, passwordHash, active: user.active ?? true, role: "EMPRESA", companyId },
          update: { name: user.name.toUpperCase(), active: user.active ?? true, role: "EMPRESA", companyId },
        });
      }

      // Sales: 8 closed sales spread over the last 30 days (6 finalized, 2 cancelled).
      const closed = await prisma.sale.count({ where: { companyId, status: { in: ["FINALIZADA", "CANCELADA"] } } });
      let createdSales = 0;
      if (closed < 5) {
        const random = rng(4242 + seedIndex);
        const [sellers, customers, products] = await Promise.all([
          prisma.user.findMany({ where: { companyId, active: true }, select: { id: true } }),
          prisma.customer.findMany({ where: { companyId, active: true }, select: { id: true, name: true } }),
          prisma.product.findMany({ where: { companyId }, select: { id: true, name: true, unit: true, price: true } }),
        ]);
        if (sellers.length && products.length) {
          for (let index = 0; index < 8; index++) {
            const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!;
            const seller = pick(sellers);
            const customer = random() < 0.75 && customers.length ? pick(customers) : null; // some "Consumidor final"
            const closedAt = new Date(Date.now() - Math.floor(random() * 30) * 86_400_000 - Math.floor(random() * 8) * 3_600_000);
            const status = index < 6 ? "FINALIZADA" : "CANCELADA";

            const lines = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, lineIndex) => {
              const product = pick(products);
              const quantityMilli = BigInt(1 + Math.floor(random() * 5)) * 1000n;
              const unitPriceCents = stringToScaled(product.price.toFixed(2), 2);
              const discountPercent = random() < 0.25 ? 1000n : null; // 10% on some items
              const amounts = itemAmounts({ quantityMilli, unitPriceCents, discountPercentHundredths: discountPercent });
              if (!amounts.ok) throw new Error("invalid demo item");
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
                createdAt: new Date(closedAt.getTime() - 15 * 60_000),
                finishedAt: closedAt,
                items: {
                  create: lines.map((line) => ({
                    seq: line.seq,
                    productId: line.productId,
                    productName: line.productName,
                    unit: line.unit,
                    quantity: line.quantity,
                    unitPrice: line.unitPrice,
                    discountPercent: line.discountPercent,
                    discountAmount: line.discountAmount,
                    total: line.total,
                  })),
                },
              },
            });
            createdSales++;
          }
        }
      }

      const counts = await Promise.all([
        prisma.customer.count({ where: { companyId } }),
        prisma.product.count({ where: { companyId } }),
        prisma.user.count({ where: { companyId } }),
        prisma.sale.count({ where: { companyId } }),
      ]);
      console.log(
        `Demo ${seed.match}: ${counts[0]} clientes, ${counts[1]} produtos, ${counts[2]} usuários, ${counts[3]} vendas` +
          ` (${createdSales} vendas novas).`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
