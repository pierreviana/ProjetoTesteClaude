import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma, type Customer } from "@/lib/generated/prisma/client";
import { CustomerNotFoundError, DuplicateEmailError } from "./errors";
import type { CustomerFilters } from "./filters";
import type { CustomerInput } from "./schema";
import { resolveOrderBy, type SortState } from "@/lib/sorting";

export type { Customer };

export const PAGE_SIZE = 10;

// Multi-company: every function takes the active `companyId` (resolved on the
// server — lib/auth/company.ts) and puts it in the WHERE, including get/update/
// delete by id, so another company's id behaves as "not found".

export interface ListCustomersParams {
  companyId: string;
  query?: string;
  page?: number;
  filters?: CustomerFilters;
  sort?: SortState;
}

// Sortable columns (allowlist). Nullable columns put empty values last.
const SORTS = {
  nome: (dir) => [{ name: dir }],
  email: (dir) => [{ email: dir }],
  telefone: (dir) => [{ phone: { sort: dir, nulls: "last" } }],
  status: (dir) => [{ active: dir }],
} satisfies Record<string, (dir: "asc" | "desc") => Prisma.CustomerOrderByWithRelationInput[]>;

function customerOrder(sort?: SortState): Prisma.CustomerOrderByWithRelationInput[] {
  return resolveOrderBy<Prisma.CustomerOrderByWithRelationInput>(SORTS, sort, [{ createdAt: "desc" }, { id: "desc" }], { id: "asc" });
}

export interface CustomerPage {
  items: Customer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

// P2002 = unique constraint violation. Uniqueness is enforced by the database
// index, so concurrent inserts are caught here (a pre-check would race).
// P2025 = record required for the operation was not found.
function mapWriteError(error: unknown, id?: string): never {
  if (isPrismaError(error, "P2002")) throw new DuplicateEmailError();
  if (id !== undefined && isPrismaError(error, "P2025")) throw new CustomerNotFoundError(id);
  throw error;
}

function customerWhere(companyId: string, query?: string, filters: CustomerFilters = {}): Prisma.CustomerWhereInput {
  const term = query?.trim() ?? "";
  const conditions: Prisma.CustomerWhereInput[] = [{ companyId }];
  if (term) {
    conditions.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    });
  }
  if (filters.status) conditions.push({ active: filters.status === "ativos" });
  if (filters.telefone) conditions.push({ phone: filters.telefone === "com" ? { not: null } : null });
  return conditions.length === 1 ? conditions[0]! : { AND: conditions };
}

export interface AllCustomers {
  items: Customer[];
  total: number;
}

/** Every customer matching the search (up to `limit`), same order as the list — for reports. */
export async function listAllCustomers(
  companyId: string,
  query: string | undefined,
  limit: number,
  filters: CustomerFilters = {},
  sort?: SortState,
): Promise<AllCustomers> {
  const where = customerWhere(companyId, query, filters);
  const [items, total] = await prisma.$transaction([
    prisma.customer.findMany({ where, orderBy: customerOrder(sort), take: limit }),
    prisma.customer.count({ where }),
  ]);
  return { items, total };
}

export async function listCustomers({ companyId, query, page = 1, filters = {}, sort }: ListCustomersParams): Promise<CustomerPage> {
  const where = customerWhere(companyId, query, filters);

  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [items, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      orderBy: customerOrder(sort),
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.customer.count({ where }),
  ]);

  return {
    items,
    total,
    page: safePage,
    pageSize: PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getCustomer(companyId: string, id: string): Promise<Customer | null> {
  return prisma.customer.findFirst({ where: { id, companyId } });
}

export async function createCustomer(companyId: string, data: CustomerInput): Promise<Customer> {
  try {
    return await prisma.customer.create({ data: { ...data, companyId } });
  } catch (error) {
    mapWriteError(error);
  }
}

export async function updateCustomer(companyId: string, id: string, data: CustomerInput): Promise<void> {
  let count: number;
  try {
    ({ count } = await prisma.customer.updateMany({ where: { id, companyId }, data }));
  } catch (error) {
    mapWriteError(error, id);
  }
  if (count === 0) throw new CustomerNotFoundError(id);
}

export async function deleteCustomer(companyId: string, id: string): Promise<void> {
  let count: number;
  try {
    ({ count } = await prisma.customer.deleteMany({ where: { id, companyId } }));
  } catch (error) {
    mapWriteError(error, id);
  }
  if (count === 0) throw new CustomerNotFoundError(id);
}
