import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/generated/prisma/client";
import type { ProductUnitCode } from "@/lib/products/units";
import { itemAmounts } from "./calc";
import { scaledToString, stringToScaled } from "./decimal";
import { checkPayments } from "./payments";
import type { FinalizePaymentsInput } from "./payments-schema";
import { SaleError } from "./errors";
import { saleDateRange, type SaleFilters } from "./filters";
import { resolveOrderBy, type SortState } from "@/lib/sorting";
import type { SaleHeaderInput, SaleItemInput } from "./schema";

// Sales data layer (business-rules.md → Sales). Every operation works on the
// *operator's own open sale*: the browser never chooses which sale to touch.
// The PDV (open sale) is not cached: live, operator-specific data. The listing
// of closed sales is cached in app/vendas/data.ts (tag "sales").

type Tx = Prisma.TransactionClient;

export interface SaleItemView {
  id: string;
  seq: number;
  productName: string;
  unit: ProductUnitCode;
  quantity: string; // "2.500"
  unitPrice: string; // "9.00"
  discountAmount: string;
  total: string;
}

export interface SaleView {
  id: string;
  number: number;
  customerId: string | null;
  customerName: string | null;
  sellerId: string;
  /** Full CPF digits — only for the open sale screen (mask elsewhere). */
  cpf: string | null;
  total: string;
  items: SaleItemView[];
}

export interface PdvProduct {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  unit: ProductUnitCode;
  price: string;
}

export interface PdvOptions {
  customers: { id: string; name: string }[];
  sellers: { id: string; name: string }[];
  products: PdvProduct[];
}

const OPTIONS_LIMIT = 500;

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// Multi-company: every function takes the active `companyId` (server-resolved).
// One open sale per operator *per company* (partial unique index).

async function findOpenSaleId(tx: Tx | typeof prisma, operatorId: string, companyId: string): Promise<string | null> {
  const sale = await tx.sale.findFirst({ where: { operatorId, companyId, status: "ABERTA" }, select: { id: true } });
  return sale?.id ?? null;
}

/** Returns the operator's open sale id in this company, creating it if needed (race-safe). */
async function ensureOpenSale(operatorId: string, companyId: string): Promise<string> {
  const existing = await findOpenSaleId(prisma, operatorId, companyId);
  if (existing) return existing;
  try {
    const created = await prisma.sale.create({ data: { operatorId, sellerId: operatorId, companyId }, select: { id: true } });
    return created.id;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await findOpenSaleId(prisma, operatorId, companyId);
    if (!raced) throw error;
    return raced;
  }
}

async function recalcTotal(tx: Tx, saleId: string): Promise<void> {
  const { _sum } = await tx.saleItem.aggregate({ where: { saleId }, _sum: { total: true } });
  await tx.sale.update({ where: { id: saleId }, data: { total: _sum.total ?? 0 }, select: { id: true } });
}

export async function getOpenSale(operatorId: string, companyId: string): Promise<SaleView | null> {
  const sale = await prisma.sale.findFirst({
    where: { operatorId, companyId, status: "ABERTA" },
    select: {
      id: true,
      number: true,
      customerId: true,
      customerName: true,
      sellerId: true,
      cpf: true,
      total: true,
      items: {
        orderBy: { seq: "asc" },
        select: { id: true, seq: true, productName: true, unit: true, quantity: true, unitPrice: true, discountAmount: true, total: true },
      },
    },
  });
  if (!sale) return null;
  return {
    ...sale,
    total: sale.total.toFixed(2),
    items: sale.items.map((item) => ({
      ...item,
      quantity: item.quantity.toFixed(3),
      unitPrice: item.unitPrice.toFixed(2),
      discountAmount: item.discountAmount.toFixed(2),
      total: item.total.toFixed(2),
    })),
  };
}

/** Sellers allowed in a company: its users and global users. */
function sellerScope(companyId: string): Prisma.UserWhereInput {
  return { OR: [{ companyId }, { role: "GLOBAL" }] };
}

export async function getPdvOptions(companyId: string): Promise<PdvOptions> {
  const [customers, sellers, products] = await prisma.$transaction([
    prisma.customer.findMany({ where: { companyId, active: true }, orderBy: { name: "asc" }, take: OPTIONS_LIMIT, select: { id: true, name: true } }),
    prisma.user.findMany({ where: { AND: [{ active: true }, sellerScope(companyId)] }, orderBy: { name: "asc" }, take: OPTIONS_LIMIT, select: { id: true, name: true } }),
    prisma.product.findMany({
      where: { companyId },
      orderBy: { name: "asc" },
      take: OPTIONS_LIMIT,
      select: { id: true, name: true, code: true, description: true, unit: true, price: true },
    }),
  ]);
  return { customers, sellers, products: products.map((product) => ({ ...product, price: product.price.toFixed(2) })) };
}

export async function updateSaleHeader(operatorId: string, companyId: string, input: SaleHeaderInput): Promise<void> {
  const [customer, seller] = await Promise.all([
    input.customerId
      ? prisma.customer.findFirst({ where: { id: input.customerId, companyId }, select: { name: true } })
      : Promise.resolve(null),
    prisma.user.findFirst({ where: { AND: [{ id: input.sellerId, active: true }, sellerScope(companyId)] }, select: { id: true } }),
  ]);
  if (input.customerId && !customer) throw new SaleError("customer_not_found");
  if (!seller) throw new SaleError("seller_invalid");

  const saleId = await ensureOpenSale(operatorId, companyId);
  await prisma.sale.update({
    where: { id: saleId },
    data: {
      customerId: input.customerId,
      customerName: customer?.name ?? null, // snapshot
      sellerId: input.sellerId,
      cpf: input.cpf,
    },
    select: { id: true },
  });
}

export async function addSaleItem(operatorId: string, companyId: string, input: SaleItemInput): Promise<void> {
  // Price, unit and name always come from the database (never from the browser),
  // and only from a product of the active company.
  const product = await prisma.product.findFirst({
    where: { id: input.productId, companyId },
    select: { id: true, name: true, unit: true, price: true },
  });
  if (!product) throw new SaleError("product_not_found");

  const amounts = itemAmounts({
    quantityMilli: input.quantity!,
    unitPriceCents: stringToScaled(product.price.toFixed(2), 2),
    discountPercentHundredths: input.discountPercent,
    discountCents: input.discountAmount,
  });
  if (!amounts.ok) throw new SaleError(amounts.error);

  const saleId = await ensureOpenSale(operatorId, companyId);
  await prisma.$transaction(async (tx) => {
    const last = await tx.saleItem.findFirst({ where: { saleId }, orderBy: { seq: "desc" }, select: { seq: true } });
    await tx.saleItem.create({
      data: {
        saleId,
        seq: (last?.seq ?? 0) + 1,
        productId: product.id,
        productName: product.name,
        unit: product.unit,
        quantity: scaledToString(input.quantity!, 3),
        unitPrice: product.price,
        discountPercent: input.discountPercent ? scaledToString(input.discountPercent, 2) : null,
        discountAmount: scaledToString(amounts.discountCents, 2),
        total: scaledToString(amounts.totalCents, 2),
      },
      select: { id: true },
    });
    await recalcTotal(tx, saleId);
  });
}

/** Removes an item of the operator's open sale (the last one when `itemId` is null). */
export async function removeSaleItem(operatorId: string, companyId: string, itemId: string | null): Promise<void> {
  const saleId = await findOpenSaleId(prisma, operatorId, companyId);
  if (!saleId) throw new SaleError("no_open_sale");
  await prisma.$transaction(async (tx) => {
    const item = await tx.saleItem.findFirst({
      // The saleId condition is the ownership check: only items of *my* open sale.
      where: itemId ? { id: itemId, saleId } : { saleId },
      orderBy: { seq: "desc" },
      select: { id: true },
    });
    if (!item) throw new SaleError("item_not_found");
    await tx.saleItem.delete({ where: { id: item.id }, select: { id: true } });
    await recalcTotal(tx, saleId);
  });
}

export interface FinalizeResult {
  number: number;
  /** Change given back, "12.50" ("0.00" when none). */
  change: string;
}

/**
 * Closes the operator's open sale with its payments (business-rules.md →
 * Payment methods). The total comes from the database; methods must be active
 * methods of this company; name/kind are copied (snapshot).
 */
export async function finalizeSale(operatorId: string, companyId: string, payments: FinalizePaymentsInput): Promise<FinalizeResult> {
  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({
      where: { operatorId, companyId, status: "ABERTA" },
      select: { id: true, number: true, total: true, _count: { select: { items: true } } },
    });
    if (!sale) throw new SaleError("no_open_sale");
    if (sale._count.items === 0) throw new SaleError("empty_sale");

    const ids = [...new Set(payments.map((payment) => payment.methodId))];
    const methods = await tx.paymentMethod.findMany({
      where: { id: { in: ids }, companyId, active: true },
      select: { id: true, name: true, kind: true },
    });
    const byId = new Map(methods.map((method) => [method.id, method]));
    if (methods.length !== ids.length) throw new SaleError("payment_method_invalid");

    const lines = payments.map((payment) => ({ ...payment, method: byId.get(payment.methodId)! }));
    const check = checkPayments(
      stringToScaled(sale.total.toFixed(2), 2),
      lines.map((line) => ({ kind: line.method.kind, amountCents: line.amount })),
    );
    if (!check.ok) throw new SaleError(check.error);

    const change = scaledToString(check.changeCents, 2);
    await tx.salePayment.createMany({
      data: lines.map((line, index) => ({
        saleId: sale.id,
        seq: index + 1,
        paymentMethodId: line.method.id,
        methodName: line.method.name,
        kind: line.method.kind,
        amount: scaledToString(line.amount, 2),
      })),
    });
    // Status guard: a concurrent finalize/cancel leaves 0 rows → nothing changes.
    const { count } = await tx.sale.updateMany({
      where: { id: sale.id, status: "ABERTA" },
      data: { status: "FINALIZADA", finishedAt: new Date(), changeAmount: change },
    });
    if (count === 0) throw new SaleError("no_open_sale");
    return { number: sale.number, change };
  });
}

export async function cancelSale(operatorId: string, companyId: string): Promise<number> {
  const sale = await prisma.sale.findFirst({ where: { operatorId, companyId, status: "ABERTA" }, select: { id: true, number: true } });
  if (!sale) throw new SaleError("no_open_sale");
  // finishedAt = closing time for both finalize and cancel (listing "Data").
  await prisma.sale.update({ where: { id: sale.id }, data: { status: "CANCELADA", finishedAt: new Date() }, select: { id: true } });
  return sale.number;
}

// ---------------------------------------------------------------------------
// Listing of closed sales (business-rules.md → Sales listing).

export const SALES_PAGE_SIZE = 10;

export interface SaleSummary {
  id: string;
  number: number;
  status: "FINALIZADA" | "CANCELADA";
  customerName: string | null;
  sellerName: string;
  /** Raw digits — callers must mask (maskCpf) before showing. */
  cpf: string | null;
  itemCount: number;
  total: string;
  closedAt: Date | null;
}

export interface SalePage {
  items: SaleSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function saleWhere(companyId: string, query: string | undefined, filters: SaleFilters): Prisma.SaleWhereInput {
  const conditions: Prisma.SaleWhereInput[] = [
    { companyId },
    { status: filters.status === "finalizadas" ? "FINALIZADA" : filters.status === "canceladas" ? "CANCELADA" : { in: ["FINALIZADA", "CANCELADA"] } },
  ];
  const term = query?.trim() ?? "";
  if (term) {
    const or: Prisma.SaleWhereInput[] = [{ customerName: { contains: term, mode: "insensitive" } }];
    if (/^\d{1,9}$/.test(term)) or.push({ number: Number(term) });
    conditions.push({ OR: or });
  }
  if (filters.vendedor) conditions.push({ sellerId: filters.vendedor });
  const range = saleDateRange(filters);
  if (range.gte || range.lt) conditions.push({ finishedAt: range });
  return { AND: conditions };
}

const summarySelect = {
  id: true,
  number: true,
  status: true,
  customerName: true,
  cpf: true,
  total: true,
  finishedAt: true,
  seller: { select: { name: true } },
  _count: { select: { items: true } },
} as const;

type SummaryRow = Prisma.SaleGetPayload<{ select: typeof summarySelect }>;

function toSummary(row: SummaryRow): SaleSummary {
  return {
    id: row.id,
    number: row.number,
    status: row.status as SaleSummary["status"],
    customerName: row.customerName,
    sellerName: row.seller.name,
    cpf: row.cpf,
    itemCount: row._count.items,
    total: row.total.toFixed(2),
    closedAt: row.finishedAt,
  };
}

// Sortable columns (allowlist), including related/aggregated ones.
const SORTS = {
  numero: (dir) => [{ number: dir }],
  data: (dir) => [{ finishedAt: { sort: dir, nulls: "last" } }],
  cliente: (dir) => [{ customerName: { sort: dir, nulls: "last" } }],
  vendedor: (dir) => [{ seller: { name: dir } }],
  itens: (dir) => [{ items: { _count: dir } }],
  status: (dir) => [{ status: dir }],
  total: (dir) => [{ total: dir }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.SaleOrderByWithRelationInput[]>;

function saleOrder(sort?: SortState): Prisma.SaleOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.SaleOrderByWithRelationInput>(
    SORTS,
    sort,
    [{ finishedAt: "desc" }, { number: "desc" }],
    { number: "desc" },
  );
}

export async function listSales({
  companyId,
  query,
  page = 1,
  filters = {},
  sort,
}: { companyId: string; query?: string; page?: number; filters?: SaleFilters; sort?: SortState }): Promise<SalePage> {
  const where = saleWhere(companyId, query, filters);
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  const [rows, total] = await prisma.$transaction([
    prisma.sale.findMany({ where, orderBy: saleOrder(sort), skip: (safePage - 1) * SALES_PAGE_SIZE, take: SALES_PAGE_SIZE, select: summarySelect }),
    prisma.sale.count({ where }),
  ]);
  return {
    items: rows.map(toSummary),
    total,
    page: safePage,
    pageSize: SALES_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / SALES_PAGE_SIZE)),
  };
}

/** Every closed sale matching search/filters (up to `limit`) — for reports. */
export async function listAllSales(
  companyId: string,
  query: string | undefined,
  limit: number,
  filters: SaleFilters = {},
  sort?: SortState,
): Promise<{ items: SaleSummary[]; total: number }> {
  const where = saleWhere(companyId, query, filters);
  const [rows, total] = await prisma.$transaction([
    prisma.sale.findMany({ where, orderBy: saleOrder(sort), take: limit, select: summarySelect }),
    prisma.sale.count({ where }),
  ]);
  return { items: rows.map(toSummary), total };
}

/** Sellers for the filter: company users + global users (inactive too: they may have old sales). */
export async function listSellerOptions(companyId: string): Promise<{ id: string; name: string }[]> {
  return prisma.user.findMany({ where: sellerScope(companyId), orderBy: { name: "asc" }, take: 500, select: { id: true, name: true } });
}
