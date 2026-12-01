import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma, type PaymentMethod } from "@/lib/generated/prisma/client";
import { resolveOrderBy, type SortState } from "@/lib/sorting";
import { DuplicatePaymentMethodError, PaymentMethodNotFoundError } from "./errors";
import type { PaymentMethodFilters } from "./filters";
import type { PaymentMethodInput } from "./schema";

export type { PaymentMethod };

export const PAGE_SIZE = 10;

// Multi-company: every function takes the server-resolved companyId and puts it
// in the WHERE (security.md). Deleting a method keeps past sales readable: the
// sale payment keeps a snapshot of the name/kind (FK set to null).

const SORTS = {
  nome: (dir) => [{ name: dir }],
  tipo: (dir) => [{ kind: dir }],
  status: (dir) => [{ active: dir }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.PaymentMethodOrderByWithRelationInput[]>;

function order(sort?: SortState): Prisma.PaymentMethodOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.PaymentMethodOrderByWithRelationInput>(SORTS, sort, [{ kind: "asc" }, { name: "asc" }], { id: "asc" });
}

function where(companyId: string, query?: string, filters: PaymentMethodFilters = {}): Prisma.PaymentMethodWhereInput {
  const conditions: Prisma.PaymentMethodWhereInput[] = [{ companyId }];
  const term = query?.trim() ?? "";
  if (term) conditions.push({ name: { contains: term, mode: "insensitive" } });
  if (filters.status) conditions.push({ active: filters.status === "ativos" });
  if (filters.tipo) conditions.push({ kind: filters.tipo });
  return conditions.length === 1 ? conditions[0]! : { AND: conditions };
}

function mapWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new DuplicatePaymentMethodError();
  throw error;
}

export interface PaymentMethodPage {
  items: PaymentMethod[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listPaymentMethods(params: {
  companyId: string;
  query?: string;
  page?: number;
  filters?: PaymentMethodFilters;
  sort?: SortState;
}): Promise<PaymentMethodPage> {
  const w = where(params.companyId, params.query, params.filters);
  const page = Number.isInteger(params.page) && params.page! > 0 ? params.page! : 1;
  const [items, total] = await prisma.$transaction([
    prisma.paymentMethod.findMany({ where: w, orderBy: order(params.sort), skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.paymentMethod.count({ where: w }),
  ]);
  return { items, total, page, pageSize: PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listAllPaymentMethods(
  companyId: string,
  query: string | undefined,
  limit: number,
  filters: PaymentMethodFilters = {},
  sort?: SortState,
): Promise<{ items: PaymentMethod[]; total: number }> {
  const w = where(companyId, query, filters);
  const [items, total] = await prisma.$transaction([
    prisma.paymentMethod.findMany({ where: w, orderBy: order(sort), take: limit }),
    prisma.paymentMethod.count({ where: w }),
  ]);
  return { items, total };
}

/** Active methods offered at checkout (PDV). */
export async function listActivePaymentMethods(companyId: string): Promise<{ id: string; name: string; kind: PaymentMethod["kind"] }[]> {
  return prisma.paymentMethod.findMany({
    where: { companyId, active: true },
    select: { id: true, name: true, kind: true },
    // Enum order puts Dinheiro first (the checkout default), then by name.
    orderBy: [{ kind: "asc" }, { name: "asc" }],
  });
}

export async function getPaymentMethod(companyId: string, id: string): Promise<PaymentMethod | null> {
  return prisma.paymentMethod.findFirst({ where: { id, companyId } });
}

export async function createPaymentMethod(companyId: string, data: PaymentMethodInput): Promise<void> {
  try {
    await prisma.paymentMethod.create({ data: { ...data, companyId } });
  } catch (error) {
    mapWriteError(error);
  }
}

export async function updatePaymentMethod(companyId: string, id: string, data: PaymentMethodInput): Promise<void> {
  let count = 0;
  try {
    ({ count } = await prisma.paymentMethod.updateMany({ where: { id, companyId }, data }));
  } catch (error) {
    mapWriteError(error);
  }
  if (count === 0) throw new PaymentMethodNotFoundError(id);
}

export async function deletePaymentMethod(companyId: string, id: string): Promise<void> {
  const { count } = await prisma.paymentMethod.deleteMany({ where: { id, companyId } });
  if (count === 0) throw new PaymentMethodNotFoundError(id);
}
