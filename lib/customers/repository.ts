import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma, type Customer } from "@/lib/generated/prisma/client";
import { CustomerNotFoundError, DuplicateEmailError } from "./errors";
import type { CustomerInput } from "./schema";

export type { Customer };

export const PAGE_SIZE = 10;

export interface ListCustomersParams {
  query?: string;
  page?: number;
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

export async function listCustomers({
  query,
  page = 1,
}: ListCustomersParams = {}): Promise<CustomerPage> {
  const term = query?.trim() ?? "";
  const where: Prisma.CustomerWhereInput = term
    ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { email: { contains: term, mode: "insensitive" } },
        ],
      }
    : {};

  const safePage = Number.isInteger(page) && page > 0 ? page : 1;

  const [items, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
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

export async function getCustomer(id: string): Promise<Customer | null> {
  return prisma.customer.findUnique({ where: { id } });
}

export async function createCustomer(data: CustomerInput): Promise<Customer> {
  try {
    return await prisma.customer.create({ data });
  } catch (error) {
    mapWriteError(error);
  }
}

export async function updateCustomer(id: string, data: CustomerInput): Promise<Customer> {
  try {
    return await prisma.customer.update({ where: { id }, data });
  } catch (error) {
    mapWriteError(error, id);
  }
}

export async function deleteCustomer(id: string): Promise<void> {
  try {
    await prisma.customer.delete({ where: { id } });
  } catch (error) {
    mapWriteError(error, id);
  }
}
